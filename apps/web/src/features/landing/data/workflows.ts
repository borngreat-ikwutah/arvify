export type WorkflowCategory = 'All' | 'Forms' | 'Summaries' | 'Alerts' | 'Notifications';

export interface WorkflowStep {
  id: string;
  label: string;
  tool: string;
  summary: string;
  iconName:
    | 'webhook'
    | 'sparkles'
    | 'send'
    | 'mail'
    | 'table'
    | 'calendar'
    | 'clock'
    | 'file-text'
    | 'message'
    | 'message-circle'
    | 'hash'
    | 'shield'
    | 'filter'
    | 'globe';
}

export interface ExampleWorkflow {
  id: string;
  title: string;
  categories: Array<Exclude<WorkflowCategory, 'All'>>;
  credits: number;
  creditNote: string;
  chain: string[];
  description: string;
  promptTemplate: string;
  steps: WorkflowStep[];
}

export const HERO_EXAMPLE_WORKFLOW: ExampleWorkflow = {
  id: 'new-form-alert',
  title: 'New form alert',
  categories: ['Forms', 'Alerts'],
  credits: 2,
  creditNote: '1 base run + AI token min',
  chain: ['Webhook', 'AI summary', 'Telegram'],
  description:
    'Catch a new website form submission, summarize what they need, and send a short alert to Telegram.',
  promptTemplate:
    'When a new lead submits my website form, summarize what they need in 2 lines and send it to my Telegram chat.',
  steps: [
    {
      id: 'webhook',
      label: 'Webhook',
      tool: 'Incoming form trigger',
      summary:
        'Listens for a new contact form submission and pulls out the name, email, and message.',
      iconName: 'webhook',
    },
    {
      id: 'ai-summary',
      label: 'AI summary',
      tool: 'Token-billed AI step',
      summary:
        'Condenses the message into two clear sentences (1 credit / 1k input tokens, 3 credits / 1k output tokens, min 1 credit).',
      iconName: 'sparkles',
    },
    {
      id: 'telegram',
      label: 'Telegram',
      tool: 'Team notification',
      summary: 'Posts the short summary to your private Telegram chat using your own bot token.',
      iconName: 'send',
    },
  ],
};

export const EXAMPLE_WORKFLOWS: ExampleWorkflow[] = [
  HERO_EXAMPLE_WORKFLOW,
  {
    id: 'inbox-summarizer',
    title: 'Inbox summarizer',
    categories: ['Summaries'],
    credits: 2,
    creditNote: '1 base run + AI token min',
    chain: ['Gmail', 'AI Step', 'Email (SMTP)'],
    description:
      'Read incoming customer emails, condense the main question into plain bullet points, and prepare a summary note.',
    promptTemplate:
      'Read incoming customer messages, summarize the key question and requested date, and send me a short digest.',
    steps: [
      {
        id: 'gmail-in',
        label: 'Gmail',
        tool: 'OAuth message input',
        summary: 'Reads incoming email subject, sender, and plain-text body with confirmation.',
        iconName: 'mail',
      },
      {
        id: 'ai-condense',
        label: 'AI Step',
        tool: 'Summary rule',
        summary: 'Condenses long messages into three short bullet points.',
        iconName: 'sparkles',
      },
      {
        id: 'digest-send',
        label: 'Email (SMTP)',
        tool: 'Summary note',
        summary: 'Sends the digest to your own inbox so you can decide how to reply.',
        iconName: 'mail',
      },
    ],
  },
  {
    id: 'api-response-notifier',
    title: 'API response notifier',
    categories: ['Alerts', 'Notifications'],
    credits: 2,
    creditNote: '1 base run + AI token min',
    chain: ['Webhook', 'HTTP Request', 'AI Step', 'Slack'],
    description:
      'Call an endpoint when triggered, turn the raw JSON response into plain English, and send a Slack notification.',
    promptTemplate:
      'When this webhook fires, fetch the status endpoint with an HTTP request, explain the response in plain English, and notify me in Slack.',
    steps: [
      {
        id: 'trigger-hook',
        label: 'Webhook',
        tool: 'Start event',
        summary: 'Starts the Autoship whenever your external tool calls this URL.',
        iconName: 'webhook',
      },
      {
        id: 'http-check',
        label: 'HTTP Request',
        tool: 'Fetch data',
        summary: 'Calls the API endpoint and passes the JSON response forward.',
        iconName: 'globe',
      },
      {
        id: 'plain-explain',
        label: 'AI Step',
        tool: 'Readable note',
        summary: 'Turns technical status fields into one clear sentence.',
        iconName: 'sparkles',
      },
      {
        id: 'notify-slack',
        label: 'Slack',
        tool: 'Incoming webhook',
        summary: 'Posts the plain-English update to your connected Slack channel.',
        iconName: 'hash',
      },
    ],
  },
];

export const HOW_IT_WORKS_STEPS = [
  {
    number: '1',
    title: 'Discover',
    detail:
      'Browse examples built for everyday tasks like lead alerts, inbox sorting, and weekly recaps.',
  },
  {
    number: '2',
    title: 'Fork',
    detail:
      'Copy a workflow into your private Autoship (project workspace) so you can adjust steps freely.',
  },
  {
    number: '3',
    title: 'Connect',
    detail: 'Add your own keys inside your private Autoship connections—never inside a shared file.',
  },
  {
    number: '4',
    title: 'Test',
    detail:
      'Preview the estimated base run and AI token cost first, then run a safe sample before publishing.',
  },
  {
    number: '5',
    title: 'Share',
    detail:
      'Publish after server-side secret scanning strips personal tokens, webhook URLs, and account IDs.',
  },
];

export const BUILDER_APPS: Array<{
  name: string;
  description: string;
  badge: string;
  isLive?: boolean;
  iconName: WorkflowStep['iconName'];
}> = [
  {
    name: 'Webhook',
    description: 'Start an Autoship when a form or external app sends data.',
    badge: 'Live in app',
    isLive: true,
    iconName: 'webhook',
  },
  {
    name: 'AI Step',
    description: 'Summarize, sort, or rewrite text using plain-English rules.',
    badge: 'Live in app',
    isLive: true,
    iconName: 'sparkles',
  },
  {
    name: 'HTTP Request',
    description: 'Fetch or send data to another service without custom scripts.',
    badge: 'Live in app',
    isLive: true,
    iconName: 'globe',
  },
  {
    name: 'Telegram',
    description: 'Send clear alerts to your own chat or private channel.',
    badge: 'Preview',
    iconName: 'send',
  },
  {
    name: 'Email (SMTP)',
    description: 'Send formatted updates through your own mail server connection.',
    badge: 'Preview',
    iconName: 'mail',
  },
  {
    name: 'Gmail',
    description: 'OAuth ready — read and send messages with confirmation.',
    badge: 'OAuth ready',
    isLive: true,
    iconName: 'mail',
  },
  {
    name: 'Google Sheets',
    description: 'OAuth ready — read and append rows with confirmation.',
    badge: 'OAuth ready',
    isLive: true,
    iconName: 'table',
  },
  {
    name: 'Slack',
    description: 'Post concise alerts to any channel with an incoming webhook.',
    badge: 'Preview',
    iconName: 'hash',
  },
  {
    name: 'WhatsApp',
    description: 'Deliver concise notifications directly to WhatsApp chats.',
    badge: 'Preview',
    iconName: 'message-circle',
  },
  {
    name: 'Schedule',
    description: 'Trigger workflows on a cadence (unattended cron coming soon).',
    badge: 'Coming soon',
    iconName: 'clock',
  },
];

export const VERSION_CONTROL_FEATURES = [
  {
    title: 'Semantic node-level diffs',
    detail:
      'Compare two versions of an Autoship and see exactly which step, prompt, or field changed—no raw JSON wall to squint at.',
    icon: 'diff' as const,
  },
  {
    title: 'Branches, commits, and safe forking',
    detail:
      'Try edits on a separate branch, save named commits as you go, and fork shared workflows into your own Autoship cleanly.',
    icon: 'branch' as const,
  },
  {
    title: 'Role-based sharing & secret scanning',
    detail:
      'Share an Autoship with the right access level while server-side secret scanning strips private keys before anything is published.',
    icon: 'shield' as const,
  },
];

export const PRICING_RULES = [
  { label: 'Welcome bonus', value: '+50 free credits on sign-in' },
  {
    label: 'Daily free refill',
    value: 'Restores up to 50 free credits each new calendar day (purchased credits above 50 stay intact)',
  },
  {
    label: 'AI step pricing',
    value: '1 credit / 1,000 input tokens · 3 credits / 1,000 output tokens (3× input; min 1 credit per AI step)',
  },
  { label: 'Workflow test run', value: '1 credit base' },
  { label: 'Format conversion', value: '5 credits per conversion' },
];

export const CREDIT_ACTIVITY_EXAMPLES = [
  {
    label: 'Welcome bonus',
    amount: '+50',
    type: 'credit' as const,
    detail: 'Free credits added on first sign-in',
  },
  {
    label: 'Format conversion',
    amount: '-5',
    type: 'debit' as const,
    detail: 'Make scenario → n8n workflow',
  },
  {
    label: 'Workflow test run',
    amount: '-1',
    type: 'debit' as const,
    detail: 'New form alert base run',
  },
  {
    label: 'AI Step · New form alert',
    amount: '-3',
    type: 'debit' as const,
    detail: '1,200 input tokens (1.2) + 600 output tokens (1.8)',
  },
  {
    label: 'Daily refill',
    amount: '+9',
    type: 'credit' as const,
    detail: 'New calendar day restore back to 50 free credits',
  },
];

export const CREDIT_PACKS = [
  {
    name: 'Starter',
    credits: '500 credits',
    price: '$9',
    note: 'Great for occasional conversions and testing.',
    featured: false,
  },
  {
    name: 'Builder',
    credits: '2,000 credits',
    price: '$29',
    note: 'Most popular for regular builders and small teams.',
    featured: true,
  },
  {
    name: 'Pro',
    credits: '10,000 credits',
    price: '$99',
    note: 'For heavy AI token usage and multi-format migrations.',
    featured: false,
  },
];

export const REAL_VS_COMING_SOON = {
  live: [
    'Firebase Auth sign-in',
    'Cloud Autoship workspace persistence',
    'Server-side secret scanning before publish',
    'Gmail & Google Sheets OAuth (read/send/append with confirmation)',
    'n8n, Make, Zapier, and Dify (YAML DSL) import-export adapters',
    'Ask Arvify assistant',
  ],
  comingSoon: [
    'Live payment checkout for credit packs (demo mode)',
    'Automatic server-side billing webhooks',
    'Unattended background cron execution',
    'Paid creator payouts on the Marketplace',
  ],
};

export const FAQ_ITEMS = [
  {
    question: 'Do I need to write code?',
    answer: 'No. You build inside your Autoship using simple forms and plain-English rules.',
  },
  {
    question: 'How do Autoships protect my team’s workflows?',
    answer:
      'Every workflow lives inside an Autoship (project workspace) with branches, commits, and semantic node-level diffs so you can see exactly what step changed before keeping it. Private keys stay in your connections, role-based sharing controls access, and server-side secret scanning strips secrets before publishing.',
  },
  {
    question: 'Are my keys shared when someone forks my workflow?',
    answer:
      'No. Keys stay inside your private Autoship connections. Forking only copies the workflow steps.',
  },
  {
    question: 'Which workflow formats can Arvify convert?',
    answer:
      'Arvify’s import-export adapters detect and support Make, n8n, Zapier, and Dify (YAML DSL). Complex custom nodes may still need a quick manual review after converting. Each format conversion costs 5 credits.',
  },
  {
    question: 'How do free credits and AI token pricing work?',
    answer:
      'You receive +50 free credits on sign-in, and each new calendar day automatically restores free accounts back up to 50 credits (purchased credits above 50 are never removed). Workflow test runs start at 1 credit base, format conversions are 5 credits, and AI steps use Claude API-style token pricing: 1 credit per 1,000 input tokens and 3 credits per 1,000 output tokens (minimum 1 credit per AI step).',
  },
  {
    question: 'Can I schedule workflows unattended yet?',
    answer:
      'Not yet. A Schedule trigger block is listed in the catalog, and unattended background cron execution is coming soon.',
  },
  {
    question: 'Can creators earn money on the Marketplace?',
    answer:
      'Paid workflow sales and creator payouts are planned next. Early builders are invited to publish free workflows first so the Marketplace grows cleanly from day one.',
  },
  {
    question: 'What is live in the full Arvify app vs. demo mode here?',
    answer:
      'This standalone landing page runs local demos only. Inside the full Arvify app, Firebase Auth, cloud Autoship persistence, server-side secret scanning, Gmail and Google Sheets OAuth, n8n/Make/Zapier/Dify adapters, and Ask Arvify are live. Payment checkout, billing webhooks, unattended cron execution, and paid creator payouts are still coming soon.',
  },
];
