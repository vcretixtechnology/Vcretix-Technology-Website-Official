export const services = [
  {
    id: "web",
    name: "Website Development",
    icon: "web",
    short: "Fast, considered websites for the people you want to reach.",
    detail:
      "Give customers a clear path from their first visit to their next step. We plan the content, design responsive pages and develop the tools your team needs to keep them useful.",
    scope: [
      "Business and corporate websites",
      "Portfolio websites and landing pages",
      "E-commerce storefronts",
      "Responsive web experiences",
      "Administrative dashboards",
      "Custom web applications",
    ],
  },
  {
    id: "apps",
    name: "Application Development",
    icon: "app",
    short: "Purpose-built applications that fit the way people work.",
    detail:
      "A good application starts with the task someone needs to finish. We map that journey, prototype the important screens and build a product around the devices and people who will use it.",
    scope: [
      "Mobile application solutions",
      "Business applications",
      "Customer-facing products",
      "Internal operations applications",
      "Customized digital products",
    ],
  },
  {
    id: "software",
    name: "Custom Software Development",
    icon: "layers",
    short: "Business software shaped around your operations.",
    detail:
      "When a spreadsheet or a collection of disconnected tools slows a team down, we design software around the actual workflow. Permissions, integrations and reporting are scoped with your team.",
    scope: [
      "Business management software",
      "Workflow management",
      "Customized dashboards",
      "Operational software",
      "Internal business tools",
      "Third-party integrations",
    ],
  },
  {
    id: "billing",
    name: "Billing and Management Systems",
    icon: "billing",
    short: "Connected tools for billing, stock and daily decisions.",
    detail:
      "Connect the sale at the counter with the work behind it. We tailor the flow of orders, inventory and reports to how your business handles its day.",
    scope: [
      "Billing and POS solutions",
      "Inventory and order management",
      "Restaurant management",
      "Employee management",
      "Business reporting",
      "Administrative dashboards",
    ],
  },
  {
    id: "automation",
    name: "AI and Automation Solutions",
    icon: "nodes",
    short: "Practical automation for time-consuming routines.",
    detail:
      "We identify repeatable steps, assess the data they depend on and agree where a person should review the result. Each integration has a defined task and a way to evaluate its output.",
    scope: [
      "AI-powered product features",
      "Workflow automation",
      "Intelligent dashboards",
      "Automated business processes",
      "Customized AI integrations",
    ],
  },
  {
    id: "branding",
    name: "Branding and Digital Solutions",
    icon: "brand",
    short: "A consistent visual voice across your digital presence.",
    detail:
      "From the first mark to a moving image, we develop assets that belong together. Identity, content and motion share a visual language that your team can carry into its next campaign.",
    scope: [
      "Brand identity and logo design",
      "Social media management",
      "Creative content",
      "Video editing",
      "Motion graphics",
      "Digital branding",
    ],
  },
];
export const serviceNames = [
  ...services.map((service) => service.name),
  "Other Requirements",
];
export const methods = ["Phone", "WhatsApp", "Email"];
export const timelines = [
  "Within a month",
  "1–3 months",
  "3–6 months",
  "Flexible",
];
