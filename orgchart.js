/**
 * OrgChart - Vanilla JS organizational chart library
 * Renders an interactive, explorable org chart with SVG connectors.
 *
 * Usage:
 *   const chart = new OrgChart(containerEl, {
 *     fetchChildren: async (parentId) => [...nodeData],
 *     profileUrl: (userId) => `/profiles/${userId}`
 *   });
 *   chart.init();
 */
(function (global) {
  'use strict';

  const DEFAULTS = {
    nodeWidth: 14.5,   // rem
    nodeGap: 1,        // rem
    levelGap: 2.75,    // rem
    animationDuration: 350,
  };

  let stylesInjected = false;

  class OrgChart {
    constructor(container, options) {
      if (!container) throw new Error('OrgChart: container element is required');
      if (!options || typeof options.fetchChildren !== 'function') {
        throw new Error('OrgChart: options.fetchChildren callback is required');
      }

      this.container = container;
      this.fetchChildren = options.fetchChildren;
      this.profileUrl = options.profileUrl || (() => '#');
      this.nodeWidth = options.nodeWidth || DEFAULTS.nodeWidth;
      this.nodeGap = options.nodeGap || DEFAULTS.nodeGap;
      this.levelGap = options.levelGap || DEFAULTS.levelGap;
      this.animationDuration = options.animationDuration || DEFAULTS.animationDuration;

      this.nodes = new Map();
      this.rootNodes = [];

      this._setup();
    }

    _setup() {
      if (!stylesInjected) {
        this._injectStyles();
        stylesInjected = true;
      }

      this.container.classList.add('oc-container');
      this.container.innerHTML = '';

      // Scrollable wrapper
      this.wrapperEl = document.createElement('div');
      this.wrapperEl.className = 'oc-wrapper';

      // SVG layer for connectors
      this.svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      this.svgEl.classList.add('oc-svg');

      // Levels container
      this.levelsEl = document.createElement('div');
      this.levelsEl.className = 'oc-levels';

      this.wrapperEl.appendChild(this.svgEl);
      this.wrapperEl.appendChild(this.levelsEl);
      this.container.appendChild(this.wrapperEl);
    }

    async init() {
      const rootData = await this.fetchChildren(null);
      if (!rootData || rootData.length === 0) {
        this.levelsEl.innerHTML = '<div class="oc-empty">No data available</div>';
        return;
      }
      this.rootNodes = rootData.map(d => this._createNode(d, null));
      this._render();
    }

    _createNode(data, parent) {
      const node = {
        id: data.id,
        name: data.name,
        leader: data.leader || null,
        employees: data.employees || [],
        hasChildren: !!data.hasChildren,
        children: null,
        expanded: false,
        loading: false,
        parent: parent,
        element: null,
      };
      this.nodes.set(node.id, node);
      return node;
    }

    async _handleToggle(nodeId) {
      const node = this.nodes.get(nodeId);
      if (!node) return;

      if (node.expanded) {
        this._collapseNode(node);
        this._render();
        return;
      }

      // Accordion: collapse expanded siblings
      const siblings = node.parent ? node.parent.children : this.rootNodes;
      for (const sibling of siblings) {
        if (sibling.id !== nodeId && sibling.expanded) {
          this._collapseNode(sibling);
        }
      }

      // Lazy load children if not yet fetched
      if (!node.children && node.hasChildren) {
        node.loading = true;
        this._render();
        try {
          const childData = await this.fetchChildren(nodeId);
          node.children = (childData || []).map(d => this._createNode(d, node));
        } catch (err) {
          console.error('OrgChart: Failed to fetch children for', nodeId, err);
          node.children = [];
        }
        node.loading = false;
      }

      node.expanded = true;
      this._render();
    }

    _collapseNode(node) {
      node.expanded = false;
      if (node.children) {
        for (const child of node.children) {
          this._collapseNode(child);
        }
      }
    }

    _getVisibleLevels() {
      const levels = [];
      let current = this.rootNodes;

      while (current && current.length > 0) {
        levels.push(current);
        const expanded = current.find(n => n.expanded);
        if (expanded && expanded.children && expanded.children.length > 0) {
          current = expanded.children;
        } else {
          break;
        }
      }

      return levels;
    }

    _render() {
      const levels = this._getVisibleLevels();

      // Store scroll position
      const scrollLeft = this.wrapperEl.scrollLeft;
      const scrollTop = this.wrapperEl.scrollTop;

      this.levelsEl.innerHTML = '';

      for (let i = 0; i < levels.length; i++) {
        const levelNodes = levels[i];
        const levelEl = document.createElement('div');
        levelEl.className = 'oc-level';

        for (const node of levelNodes) {
          const nodeEl = this._createNodeElement(node);
          node.element = nodeEl;
          levelEl.appendChild(nodeEl);
        }

        this.levelsEl.appendChild(levelEl);
      }

      // Restore scroll position
      this.wrapperEl.scrollLeft = scrollLeft;
      this.wrapperEl.scrollTop = scrollTop;

      // Draw connectors after layout
      requestAnimationFrame(() => {
        this._updateConnectors(levels);
        this._scrollToExpanded(levels);
      });
    }

    _createNodeElement(node) {
      const el = document.createElement('div');
      el.className = 'oc-node';
      if (node.expanded) el.classList.add('oc-node--expanded');
      if (node.loading) el.classList.add('oc-node--loading');
      el.style.width = this.nodeWidth + 'rem';
      el.dataset.nodeId = node.id;

      // Header
      const header = document.createElement('div');
      header.className = 'oc-node__header';

      const title = document.createElement('span');
      title.className = 'oc-node__title';
      title.textContent = node.name;
      header.appendChild(title);

      if (node.hasChildren) {
        const btn = document.createElement('button');
        btn.className = 'oc-node__toggle';
        btn.setAttribute('aria-label', node.expanded ? 'Collapse' : 'Expand');
        if (node.loading) {
          btn.innerHTML = '<span class="oc-spinner"></span>';
          btn.disabled = true;
        } else {
          btn.innerHTML = node.expanded
            ? '<svg viewBox="0 0 16 16" width="14" height="14"><path d="M4 10l4-4 4 4" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>'
            : '<svg viewBox="0 0 16 16" width="14" height="14"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
        }
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this._handleToggle(node.id);
        });
        header.appendChild(btn);
      }

      el.appendChild(header);

      // Leader
      if (node.leader) {
        const leaderEl = document.createElement('div');
        leaderEl.className = 'oc-node__leader';

        const badge = document.createElement('span');
        badge.className = 'oc-badge oc-badge--leader';
        badge.textContent = 'Leader';
        leaderEl.appendChild(badge);

        leaderEl.appendChild(this._createPersonElement(node.leader));
        el.appendChild(leaderEl);
      }

      // Employees
      if (node.employees.length > 0) {
        const empSection = document.createElement('div');
        empSection.className = 'oc-node__employees';

        const empLabel = document.createElement('span');
        empLabel.className = 'oc-badge oc-badge--employees';
        empLabel.textContent = 'Employees (' + node.employees.length + ')';
        empSection.appendChild(empLabel);

        for (const emp of node.employees) {
          empSection.appendChild(this._createPersonElement(emp));
        }

        el.appendChild(empSection);
      }

      // Make header clickable to expand if has children
      if (node.hasChildren) {
        header.style.cursor = 'pointer';
        header.addEventListener('click', () => this._handleToggle(node.id));
      }

      return el;
    }

    _createPersonElement(person) {
      const row = document.createElement('div');
      row.className = 'oc-person';

      const link = document.createElement('a');
      link.className = 'oc-person__name';
      link.href = this.profileUrl(person.userId);
      link.textContent = person.name;
      link.title = 'View profile: ' + person.name;
      row.appendChild(link);

      const info = document.createElement('span');
      info.className = 'oc-person__info';
      info.textContent = person.role + ' \u00B7 ' + person.userId;
      row.appendChild(info);

      return row;
    }

    _updateConnectors(levels) {
      // Clear SVG
      while (this.svgEl.firstChild) {
        this.svgEl.removeChild(this.svgEl.firstChild);
      }

      const wrapperRect = this.wrapperEl.getBoundingClientRect();
      const scrollLeft = this.wrapperEl.scrollLeft;
      const scrollTop = this.wrapperEl.scrollTop;

      // Size SVG to content
      const contentWidth = this.levelsEl.scrollWidth;
      const contentHeight = this.levelsEl.scrollHeight;
      this.svgEl.setAttribute('width', contentWidth);
      this.svgEl.setAttribute('height', contentHeight);
      this.svgEl.style.width = contentWidth + 'px';
      this.svgEl.style.height = contentHeight + 'px';

      for (let i = 0; i < levels.length - 1; i++) {
        const parentLevel = levels[i];
        const childLevel = levels[i + 1];
        const expandedParent = parentLevel.find(n => n.expanded);

        if (!expandedParent || !expandedParent.element) continue;

        const parentRect = expandedParent.element.getBoundingClientRect();
        const parentX = parentRect.left - wrapperRect.left + scrollLeft + parentRect.width / 2;
        const parentY = parentRect.top - wrapperRect.top + scrollTop + parentRect.height;

        for (const child of childLevel) {
          if (!child.element) continue;

          const childRect = child.element.getBoundingClientRect();
          const childX = childRect.left - wrapperRect.left + scrollLeft + childRect.width / 2;
          const childY = childRect.top - wrapperRect.top + scrollTop;

          const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          const midY = (parentY + childY) / 2;

          const d = `M ${parentX} ${parentY} C ${parentX} ${midY}, ${childX} ${midY}, ${childX} ${childY}`;
          path.setAttribute('d', d);
          path.classList.add('oc-connector');

          this.svgEl.appendChild(path);
        }
      }
    }

    _scrollToExpanded(levels) {
      // Scroll to keep the latest expanded level visible
      if (levels.length < 2) return;

      const lastLevel = levels[levels.length - 1];
      if (!lastLevel || lastLevel.length === 0) return;

      const firstNode = lastLevel[0].element;
      if (!firstNode) return;

      const wrapperRect = this.wrapperEl.getBoundingClientRect();
      const nodeRect = firstNode.getBoundingClientRect();

      // Horizontal: center the last level's nodes
      const lastLevelNodes = lastLevel.map(n => n.element).filter(Boolean);
      if (lastLevelNodes.length > 0) {
        const firstRect = lastLevelNodes[0].getBoundingClientRect();
        const lastRect = lastLevelNodes[lastLevelNodes.length - 1].getBoundingClientRect();
        const levelCenter = (firstRect.left + lastRect.right) / 2;
        const wrapperCenter = wrapperRect.left + wrapperRect.width / 2;
        const diff = levelCenter - wrapperCenter;

        if (Math.abs(diff) > 50) {
          this.wrapperEl.scrollBy({ left: diff, behavior: 'smooth' });
        }
      }

      // Vertical: scroll down if the new level is below the fold
      if (nodeRect.bottom > wrapperRect.bottom) {
        this.wrapperEl.scrollBy({
          top: nodeRect.bottom - wrapperRect.bottom + 40,
          behavior: 'smooth',
        });
      }
    }

    _injectStyles() {
      const style = document.createElement('style');
      style.textContent = `
        .oc-container {
          position: relative;
          width: 100%;
          height: 100%;
          overflow: hidden;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          font-size: 0.875rem;
          color: #1a1a2e;
        }

        .oc-wrapper {
          position: relative;
          width: 100%;
          height: 100%;
          overflow: auto;
        }

        .oc-svg {
          position: absolute;
          top: 0;
          left: 0;
          pointer-events: none;
          z-index: 0;
        }

        .oc-connector {
          fill: none;
          stroke: #94a3b8;
          stroke-width: 2;
          stroke-dasharray: 1000;
          stroke-dashoffset: 1000;
          animation: oc-draw-line 0.5s ease forwards;
        }

        @keyframes oc-draw-line {
          to { stroke-dashoffset: 0; }
        }

        .oc-levels {
          position: relative;
          z-index: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 1.5rem 1.5rem 3.75rem;
          min-width: min-content;
        }

        .oc-level {
          display: flex;
          justify-content: center;
          gap: ${DEFAULTS.nodeGap}rem;
          margin-bottom: ${DEFAULTS.levelGap}rem;
          animation: oc-fade-in 0.3s ease;
        }

        @keyframes oc-fade-in {
          from { opacity: 0; transform: translateY(-0.625rem); }
          to   { opacity: 1; transform: translateY(0); }
        }

        .oc-node {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 0.5rem;
          box-shadow: 0 0.0625rem 0.1875rem rgba(0,0,0,0.06);
          overflow: hidden;
          transition: box-shadow 0.2s, border-color 0.2s;
          flex-shrink: 0;
        }

        .oc-node:hover {
          box-shadow: 0 0.125rem 0.5rem rgba(0,0,0,0.1);
        }

        .oc-node--expanded {
          border-color: #6366f1;
          box-shadow: 0 0 0 0.125rem rgba(99,102,241,0.12), 0 0.125rem 0.375rem rgba(0,0,0,0.08);
        }

        .oc-node__header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0.45rem 0.625rem;
          background: linear-gradient(135deg, #4f46e5, #6366f1);
          color: #ffffff;
          gap: 0.375rem;
        }

        .oc-node__title {
          font-weight: 600;
          font-size: 0.75rem;
          letter-spacing: 0.02em;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .oc-node__toggle {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 1.375rem;
          height: 1.375rem;
          border: none;
          border-radius: 0.3125rem;
          background: rgba(255,255,255,0.2);
          color: #ffffff;
          cursor: pointer;
          flex-shrink: 0;
          transition: background 0.15s;
        }

        .oc-node__toggle:hover {
          background: rgba(255,255,255,0.35);
        }

        .oc-node__toggle:disabled {
          cursor: wait;
          opacity: 0.7;
        }

        .oc-spinner {
          display: inline-block;
          width: 0.875rem;
          height: 0.875rem;
          border: 0.125rem solid rgba(255,255,255,0.3);
          border-top-color: #ffffff;
          border-radius: 50%;
          animation: oc-spin 0.6s linear infinite;
        }

        @keyframes oc-spin {
          to { transform: rotate(360deg); }
        }

        .oc-node__leader {
          padding: 0.35rem 0.625rem 0.3rem;
          border-bottom: 1px solid #f1f5f9;
        }

        .oc-node__employees {
          padding: 0.3rem 0.625rem 0.4rem;
        }

        .oc-badge {
          display: inline-block;
          font-size: 0.5625rem;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          padding: 0.0625rem 0.3125rem;
          border-radius: 0.1875rem;
          margin-bottom: 0.1875rem;
        }

        .oc-badge--leader {
          background: #ede9fe;
          color: #6d28d9;
        }

        .oc-badge--employees {
          background: #f0fdf4;
          color: #15803d;
        }

        .oc-person {
          padding: 0.125rem 0;
        }

        .oc-person__name {
          display: inline;
          color: #4f46e5;
          text-decoration: none;
          font-weight: 500;
          font-size: 0.75rem;
          line-height: 1.2;
        }

        .oc-person__name:hover {
          text-decoration: underline;
          color: #4338ca;
        }

        .oc-person__info {
          display: inline;
          font-size: 0.625rem;
          color: #64748b;
          margin-left: 0.25rem;
        }

        .oc-empty {
          text-align: center;
          padding: 3.75rem 1.25rem;
          color: #94a3b8;
          font-size: 1rem;
        }
      `;
      document.head.appendChild(style);
    }
  }

  global.OrgChart = OrgChart;
})(window);
