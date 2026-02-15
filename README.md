# OrgChart.js

A lightweight, zero-dependency vanilla JavaScript library for rendering interactive organizational charts with SVG connectors.

## Features

- **Zero dependencies** -- pure vanilla JS, no build step required
- **Lazy loading** -- child nodes are fetched on demand via an async callback
- **Accordion navigation** -- expanding a node auto-collapses its siblings, keeping the view focused
- **SVG bezier connectors** -- smooth curved lines drawn between parent and child nodes
- **Fully themeable** -- override any `.oc-*` CSS class to match your brand
- **Responsive units** -- all sizing in `rem` so the chart scales with the root font size

## Quick Start

Include the script and create a container:

```html
<div id="chart" style="width: 100%; height: 100vh;"></div>
<script src="orgchart.js"></script>
<script>
  const chart = new OrgChart(document.getElementById('chart'), {
    fetchChildren: async (parentId) => {
      const res = await fetch(`/api/org/${parentId || 'root'}/children`);
      return res.json();
    },
    profileUrl: (userId) => `/profiles/${userId}`,
  });

  chart.init();
</script>
```

## API

### `new OrgChart(container, options)`

| Option | Type | Required | Description |
|---|---|---|---|
| `fetchChildren` | `async (parentId: string \| null) => NodeData[]` | Yes | Called with `null` for the root level, then with a node's `id` to load its children. |
| `profileUrl` | `(userId: string) => string` | No | Returns a URL for a person's profile link. Defaults to `'#'`. |
| `nodeWidth` | `number` | No | Node card width in `rem`. Default: `14.5` |
| `nodeGap` | `number` | No | Horizontal gap between sibling nodes in `rem`. Default: `1` |
| `levelGap` | `number` | No | Vertical gap between levels in `rem`. Default: `2.75` |

### `chart.init()`

Fetches the root nodes and renders the initial view.

### Node Data Format

Each object returned by `fetchChildren` should have this shape:

```js
{
  id: 'unit-42',               // unique identifier
  name: 'Engineering',          // display name for the unit
  hasChildren: true,            // whether this node can be expanded
  leader: {                     // optional -- the unit's leader
    name: 'Jane Smith',
    role: 'VP Engineering',
    userId: 'EMP-001',
  },
  employees: [                  // people assigned to this unit
    { name: 'Bob Lee', role: 'Senior Dev', userId: 'EMP-002' },
  ],
}
```

## Theming

The library injects its own default styles. To apply a custom color scheme, override the `.oc-*` classes in your own CSS, scoped under a wrapper class:

```css
/* Example: corporate teal theme */
.my-theme .oc-node__header {
  background: linear-gradient(135deg, #0d9488, #14b8a6);
}

.my-theme .oc-node--expanded {
  border-color: #14b8a6;
}

.my-theme .oc-person__name {
  color: #0d9488;
}

.my-theme .oc-badge--leader {
  background: #ccfbf1;
  color: #0f766e;
}
```

The demo (`index.html`) includes a working theme switcher with three themes (Default, Teal Corp, Dark Ember) as a reference.

### Key CSS Classes

| Class | Element |
|---|---|
| `.oc-node` | Card container |
| `.oc-node--expanded` | Currently expanded card |
| `.oc-node__header` | Card header with unit name |
| `.oc-node__title` | Unit name text |
| `.oc-node__toggle` | Expand/collapse button |
| `.oc-node__leader` | Leader section |
| `.oc-node__employees` | Employees section |
| `.oc-badge--leader` | "Leader" label |
| `.oc-badge--employees` | "Employees" label |
| `.oc-person__name` | Person name link |
| `.oc-person__info` | Role and user ID text |
| `.oc-connector` | SVG bezier connector lines |

## Running the Demo

No build step needed. Serve the files with any static server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`. The demo uses mock data with a simulated async delay to demonstrate lazy loading.

## License

MIT
