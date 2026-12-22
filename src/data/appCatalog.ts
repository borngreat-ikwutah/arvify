/**
 * Arvify Data-Driven App Catalog
 *
 * Adding a new app to Arvify ONLY requires adding a new entry to `APP_CATALOG` below.
 * The App Picker, Step Configuration Panel, Connection Forms, Validation Engine,
 * Canvas Badges, and Export helpers all read directly from this file — no new UI code needed.
 */

export type AppCredentialType =
  | 'none'
  | 'apiKey'
  | 'botToken'
  | 'webhookUrl'
  | 'smtp'
  | 'oauth';

export type AppCategory =
  | 'Triggers'
  | 'Messaging'
  | 'AI'
  | 'Data'
  | 'Utilities';

export type AppFieldType =
  | 'text'
  | 'longText'
  | 'number'
  | 'dropdown'
  | 'toggle'
  | 'json';

export interface AppFieldOption {
  label: string;
  value: string;
}

export interface AppFieldDefinition {
  key: string;
  label: string;
  type: AppFieldType;
  required: boolean;
  placeholder?: string;
  helpText?: string;
  options?: AppFieldOption[];
  /** Optional dynamic option source hydrated by StepConfigPanel */
  optionsSource?: 'assistants';
  defaultValue?: any;
  supportsVariables: boolean;
}

export interface AppActionDefinition {
  id: string;
  label: string;
  description: string;
  kind: 'trigger' | 'action';
  fields: AppFieldDefinition[];
  /** Sample output field keys exposed to later steps for variable insertion */
  sampleOutputKeys?: { key: string; label: string; example: string }[];
}

export interface AppDefinition {
  id: string;
  name: string;
  /** Lucide icon identifier resolved by <AppIcon name={app.icon} /> */
  icon: string;
  category: AppCategory;
  description: string;
  /** Accent color token aligned with Arvify's warm palette */
  accent?: 'maroon' | 'forest' | 'teal' | 'amber' | 'slate';
  credentialType: AppCredentialType;
  /** Legacy canvas WorkflowNode.type mapping for backward compatibility */
  legacyNodeType:
    | 'webhook'
    | 'http_request'
    | 'notification'
    | 'ai_agent'
    | 'schedule'
    | 'action'
    | 'condition'
    | 'code'
    | 'manual'
    | 'end';
  comingSoon?: boolean;
  oauthComingSoon?: boolean;
  triggers: AppActionDefinition[];
  actions: AppActionDefinition[];
}

export interface CredentialFieldDefinition {
  key: string;
  label: string;
  type: 'text' | 'password' | 'number' | 'url';
  required: boolean;
  placeholder?: string;
  helpText?: string;
  isSecret: boolean;
  defaultValue?: string;
}

/**
 * Schema for generating the "New connection" form per credentialType.
 */
export const CREDENTIAL_SCHEMAS: Record<
  Exclude<AppCredentialType, 'none' | 'oauth'>,
  { label: string; description: string; fields: CredentialFieldDefinition[] }
> = {
  apiKey: {
    label: 'API Key',
    description: 'Authenticate requests with a secret API key or bearer token.',
    fields: [
      {
        key: 'apiKey',
        label: 'API Key',
        type: 'password',
        required: true,
        placeholder: 'sk-••••••••••••••••',
        helpText: 'Masked immediately after saving and never shown in full again.',
        isSecret: true
      },
      {
        key: 'baseUrl',
        label: 'Base URL (optional)',
        type: 'url',
        required: false,
        placeholder: 'https://api.example.com',
        helpText: 'Leave blank to use the default service URL.',
        isSecret: false
      }
    ]
  },
  botToken: {
    label: 'Bot Token',
    description: 'Paste the token issued by your bot provider (for example @BotFather on Telegram).',
    fields: [
      {
        key: 'botToken',
        label: 'Bot Token',
        type: 'password',
        required: true,
        placeholder: '123456789:ABCdefGHIjklMNOpqrsTUVwxyz',
        helpText: 'Stored masked. Never embedded inside workflow JSON exports.',
        isSecret: true
      }
    ]
  },
  webhookUrl: {
    label: 'Incoming Webhook URL',
    description: 'Use an incoming webhook URL created inside your workspace settings.',
    fields: [
      {
        key: 'webhookUrl',
        label: 'Webhook URL',
        type: 'password',
        required: true,
        placeholder: 'https://hooks.slack.com/services/T00/B00/XXXX',
        helpText: 'Webhook URLs contain secret tokens, so they are masked after saving.',
        isSecret: true
      }
    ]
  },
  smtp: {
    label: 'SMTP Email Server',
    description: 'Connect an email inbox or transactional SMTP provider to send messages.',
    fields: [
      {
        key: 'host',
        label: 'SMTP Host',
        type: 'text',
        required: true,
        placeholder: 'smtp.gmail.com',
        isSecret: false
      },
      {
        key: 'port',
        label: 'Port',
        type: 'number',
        required: true,
        placeholder: '587',
        defaultValue: '587',
        helpText: 'Common ports: 587 (TLS) or 465 (SSL).',
        isSecret: false
      },
      {
        key: 'user',
        label: 'Username / Email',
        type: 'text',
        required: true,
        placeholder: 'you@yourbusiness.com',
        isSecret: false
      },
      {
        key: 'password',
        label: 'Password / App Password',
        type: 'password',
        required: true,
        placeholder: '••••••••••••••••',
        helpText: 'Use an app-specific password when possible. Masked after saving.',
        isSecret: true
      }
    ]
  }
};

export const APP_CATEGORIES: AppCategory[] = [
  'Triggers',
  'Messaging',
  'AI',
  'Data',
  'Utilities'
];

export const APP_CATALOG: AppDefinition[] = [
  {
    id: 'webhook',
    name: 'Webhook',
    icon: 'Webhook',
    category: 'Triggers',
    description: 'Start a workflow instantly when another app or form sends data to a link.',
    accent: 'maroon',
    credentialType: 'none',
    legacyNodeType: 'webhook',
    triggers: [
      {
        id: 'receive_data',
        label: 'Receive Data',
        description: 'Listen on a unique URL and pass the incoming payload to the next steps.',
        kind: 'trigger',
        fields: [
          {
            key: 'path',
            label: 'Webhook Path',
            type: 'text',
            required: true,
            placeholder: '/hooks/new-lead',
            helpText: 'A short unique path for this trigger (starts with /).',
            defaultValue: '/hooks/incoming',
            supportsVariables: false
          },
          {
            key: 'method',
            label: 'HTTP Method',
            type: 'dropdown',
            required: true,
            defaultValue: 'POST',
            options: [
              { label: 'POST (recommended)', value: 'POST' },
              { label: 'GET', value: 'GET' },
              { label: 'PUT', value: 'PUT' }
            ],
            helpText: 'Choose the method the sending app uses.',
            supportsVariables: false
          },
          {
            key: 'respondImmediately',
            label: 'Respond Immediately',
            type: 'toggle',
            required: false,
            defaultValue: true,
            helpText: 'Send a quick 200 OK back right away so the sender never times out.',
            supportsVariables: false
          }
        ],
        sampleOutputKeys: [
          { key: 'body', label: 'Request Body', example: '{ "name": "Maya", "email": "maya@example.com" }' },
          { key: 'headers', label: 'Headers', example: '{ "content-type": "application/json" }' },
          { key: 'method', label: 'Method', example: 'POST' },
          { key: 'receivedAt', label: 'Received At', example: '2026-12-18T13:15:00Z' }
        ]
      }
    ],
    actions: []
  },
  {
    id: 'schedule',
    name: 'Schedule',
    icon: 'Clock',
    category: 'Triggers',
    description: 'Run your workflow automatically every few minutes, hours, or daily at a set time.',
    accent: 'forest',
    credentialType: 'none',
    legacyNodeType: 'schedule',
    triggers: [
      {
        id: 'on_schedule',
        label: 'Run on a Schedule',
        description: 'Trigger this workflow on a repeating timer.',
        kind: 'trigger',
        fields: [
          {
            key: 'frequency',
            label: 'Repeat Frequency',
            type: 'dropdown',
            required: true,
            defaultValue: 'daily',
            options: [
              { label: 'Every X minutes', value: 'minutes' },
              { label: 'Every X hours', value: 'hours' },
              { label: 'Daily at a specific time', value: 'daily' }
            ],
            helpText: 'Pick how often this workflow should start.',
            supportsVariables: false
          },
          {
            key: 'interval',
            label: 'Every (Minutes / Hours)',
            type: 'number',
            required: false,
            placeholder: '15',
            defaultValue: 15,
            helpText: 'Used when frequency is set to every X minutes or hours.',
            supportsVariables: false
          },
          {
            key: 'timeOfDay',
            label: 'Time of Day (24h)',
            type: 'text',
            required: false,
            placeholder: '09:00',
            defaultValue: '09:00',
            helpText: 'Used for daily runs, e.g. 09:00 or 17:30.',
            supportsVariables: false
          },
          {
            key: 'timezone',
            label: 'Timezone',
            type: 'dropdown',
            required: false,
            defaultValue: 'UTC',
            options: [
              { label: 'UTC', value: 'UTC' },
              { label: 'America/New_York (EST/EDT)', value: 'America/New_York' },
              { label: 'America/Los_Angeles (PST/PDT)', value: 'America/Los_Angeles' },
              { label: 'Europe/London (GMT/BST)', value: 'Europe/London' },
              { label: 'Africa/Lagos (WAT)', value: 'Africa/Lagos' },
              { label: 'Asia/Singapore (SGT)', value: 'Asia/Singapore' }
            ],
            supportsVariables: false
          }
        ],
        sampleOutputKeys: [
          { key: 'runAt', label: 'Run Time', example: '2026-12-18T09:00:00Z' },
          { key: 'frequency', label: 'Frequency', example: 'daily' },
          { key: 'timezone', label: 'Timezone', example: 'UTC' }
        ]
      }
    ],
    actions: []
  },
  {
    id: 'http',
    name: 'HTTP Request',
    icon: 'Globe',
    category: 'Utilities',
    description: 'Call any web API or endpoint using GET, POST, PUT, PATCH, or DELETE.',
    accent: 'forest',
    credentialType: 'apiKey',
    legacyNodeType: 'http_request',
    triggers: [],
    actions: [
      {
        id: 'send_request',
        label: 'Make Request',
        description: 'Send an HTTP request and use the JSON response in later steps.',
        kind: 'action',
        fields: [
          {
            key: 'method',
            label: 'Method',
            type: 'dropdown',
            required: true,
            defaultValue: 'GET',
            options: [
              { label: 'GET', value: 'GET' },
              { label: 'POST', value: 'POST' },
              { label: 'PUT', value: 'PUT' },
              { label: 'PATCH', value: 'PATCH' },
              { label: 'DELETE', value: 'DELETE' }
            ],
            supportsVariables: false
          },
          {
            key: 'url',
            label: 'URL',
            type: 'text',
            required: true,
            placeholder: 'https://api.example.com/v1/orders',
            helpText: 'Full URL starting with https:// or http://.',
            supportsVariables: true
          },
          {
            key: 'headers',
            label: 'Headers (JSON)',
            type: 'json',
            required: false,
            placeholder: '{\n  "Content-Type": "application/json"\n}',
            helpText: 'Optional key-value HTTP headers formatted as valid JSON.',
            supportsVariables: true
          },
          {
            key: 'body',
            label: 'Body (JSON)',
            type: 'json',
            required: false,
            placeholder: '{\n  "name": "{{step1.body}}"\n}',
            helpText: 'Optional request body sent with POST, PUT, or PATCH.',
            supportsVariables: true
          }
        ],
        sampleOutputKeys: [
          { key: 'status', label: 'Status Code', example: '200' },
          { key: 'body', label: 'Response Body', example: '{ "ok": true, "id": "ord_123" }' },
          { key: 'headers', label: 'Response Headers', example: '{ "content-type": "application/json" }' }
        ]
      }
    ]
  },
  {
    id: 'telegram',
    name: 'Telegram',
    icon: 'Send',
    category: 'Messaging',
    description: 'Send instant messages, alerts, or updates through your Telegram bot.',
    accent: 'teal',
    credentialType: 'botToken',
    legacyNodeType: 'notification',
    triggers: [],
    actions: [
      {
        id: 'send_message',
        label: 'Send Message',
        description: 'Send a text message to a Telegram chat, group, or channel.',
        kind: 'action',
        fields: [
          {
            key: 'chatId',
            label: 'Chat ID',
            type: 'text',
            required: true,
            placeholder: '-1001234567890 or @mychannel',
            helpText: 'Numeric chat ID or public @channel username.',
            supportsVariables: true
          },
          {
            key: 'text',
            label: 'Message Text',
            type: 'longText',
            required: true,
            placeholder: 'New alert: {{step1.body}}',
            helpText: 'The message your bot will send to the chat.',
            supportsVariables: true
          },
          {
            key: 'parseMode',
            label: 'Formatting (Parse Mode)',
            type: 'dropdown',
            required: false,
            defaultValue: 'HTML',
            options: [
              { label: 'Plain Text', value: 'None' },
              { label: 'HTML', value: 'HTML' },
              { label: 'Markdown', value: 'MarkdownV2' }
            ],
            helpText: 'Allow bold, links, and formatting in your message.',
            supportsVariables: false
          }
        ],
        sampleOutputKeys: [
          { key: 'messageId', label: 'Message ID', example: '4821' },
          { key: 'chatId', label: 'Chat ID', example: '-1001234567890' },
          { key: 'ok', label: 'Delivered', example: 'true' }
        ]
      }
    ]
  },
  {
    id: 'email',
    name: 'Email',
    icon: 'Mail',
    category: 'Messaging',
    description: 'Send customer emails, summaries, or internal alerts using your SMTP server.',
    accent: 'maroon',
    credentialType: 'smtp',
    legacyNodeType: 'notification',
    triggers: [],
    actions: [
      {
        id: 'send_email',
        label: 'Send Email',
        description: 'Deliver an email with a custom recipient, subject, and message body.',
        kind: 'action',
        fields: [
          {
            key: 'to',
            label: 'To',
            type: 'text',
            required: true,
            placeholder: 'customer@example.com',
            helpText: 'Recipient email address (or comma-separated addresses).',
            supportsVariables: true
          },
          {
            key: 'subject',
            label: 'Subject',
            type: 'text',
            required: true,
            placeholder: 'Your order update',
            helpText: 'Short subject line shown in the inbox.',
            supportsVariables: true
          },
          {
            key: 'body',
            label: 'Email Body',
            type: 'longText',
            required: true,
            placeholder: 'Hi there,\n\nHere is your latest update:\n{{step1.body}}',
            helpText: 'Write your email message in plain text or use variables.',
            supportsVariables: true
          }
        ],
        sampleOutputKeys: [
          { key: 'messageId', label: 'Message ID', example: '<msg_9821@arvify.local>' },
          { key: 'accepted', label: 'Accepted Recipients', example: '["customer@example.com"]' },
          { key: 'ok', label: 'Sent', example: 'true' }
        ]
      }
    ]
  },
  {
    id: 'slack',
    name: 'Slack',
    icon: 'MessageSquare',
    category: 'Messaging',
    description: 'Post formatted updates and team alerts to Slack via an incoming webhook URL.',
    accent: 'forest',
    credentialType: 'webhookUrl',
    legacyNodeType: 'notification',
    triggers: [],
    actions: [
      {
        id: 'post_message',
        label: 'Post Message',
        description: 'Send a message to your connected Slack channel webhook.',
        kind: 'action',
        fields: [
          {
            key: 'text',
            label: 'Message Text',
            type: 'longText',
            required: true,
            placeholder: 'Heads up! New activity: {{step1.body}}',
            helpText: 'Message posted to the channel tied to your Slack webhook URL.',
            supportsVariables: true
          },
          {
            key: 'channel',
            label: 'Channel Override (optional)',
            type: 'text',
            required: false,
            placeholder: '#support-alerts',
            helpText: 'Optional for legacy webhooks that allow choosing a channel.',
            supportsVariables: true
          },
          {
            key: 'username',
            label: 'Display Name (optional)',
            type: 'text',
            required: false,
            placeholder: 'Arvify Bot',
            helpText: 'Optional sender name shown in Slack.',
            supportsVariables: false
          }
        ],
        sampleOutputKeys: [
          { key: 'ok', label: 'Posted', example: 'true' },
          { key: 'channel', label: 'Channel', example: '#support-alerts' },
          { key: 'ts', label: 'Timestamp', example: '1766082900.001200' }
        ]
      }
    ]
  },
  {
    id: 'ai_step',
    name: 'AI Step',
    icon: 'Bot',
    category: 'AI',
    description: 'Run one of your saved AI Assistants to read, summarize, classify, or write replies.',
    accent: 'amber',
    credentialType: 'none',
    legacyNodeType: 'ai_agent',
    triggers: [],
    actions: [
      {
        id: 'run_assistant',
        label: 'Run AI Assistant',
        description: 'Send a message or data from an earlier step to a saved AI Assistant.',
        kind: 'action',
        fields: [
          {
            key: 'assistantId',
            label: 'AI Assistant',
            type: 'dropdown',
            required: true,
            optionsSource: 'assistants',
            options: [],
            helpText: 'Choose one of your saved AI Assistants from Assistant Builder.',
            supportsVariables: false
          },
          {
            key: 'message',
            label: 'Input Message',
            type: 'longText',
            required: true,
            placeholder: 'Summarize this customer request:\n{{step1.body}}',
            helpText: 'What should the assistant read, answer, or transform?',
            supportsVariables: true
          }
        ],
        sampleOutputKeys: [
          { key: 'output', label: 'AI Reply', example: 'Customer asked for a refund on order #402.' },
          { key: 'summary', label: 'Summary', example: 'Refund request — medium urgency.' },
          { key: 'confidence', label: 'Confidence', example: '0.94' }
        ]
      }
    ]
  },
  // --- Unlocked Apps: WhatsApp, Gmail (Google OAuth), Google Sheets (Google OAuth) ---
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    icon: 'MessageCircle',
    category: 'Messaging',
    description: 'Send approved templates and chat replies with WhatsApp Business Cloud API.',
    accent: 'forest',
    credentialType: 'apiKey',
    legacyNodeType: 'notification',
    triggers: [],
    actions: [
      {
        id: 'send_whatsapp',
        label: 'Send WhatsApp Message',
        description: 'Send a text or template message via WhatsApp Business Cloud API.',
        kind: 'action',
        fields: [
          {
            key: 'phoneNumberId',
            label: 'Business Phone Number ID',
            type: 'text',
            required: true,
            placeholder: '104928172635490',
            helpText: 'Found in your Meta WhatsApp Business API dashboard.',
            supportsVariables: false
          },
          {
            key: 'to',
            label: 'Recipient Phone (E.164)',
            type: 'text',
            required: true,
            placeholder: '+15551234567',
            helpText: 'Include country code without spaces, e.g. +15551234567.',
            supportsVariables: true
          },
          {
            key: 'message',
            label: 'Message Text',
            type: 'longText',
            required: true,
            placeholder: 'Hi {{step1.body}}, thanks for reaching out!',
            helpText: 'Plain text reply or message body to deliver.',
            supportsVariables: true
          },
          {
            key: 'templateName',
            label: 'Template Name (optional)',
            type: 'text',
            required: false,
            placeholder: 'order_confirmation',
            helpText: 'Optional Meta-approved template name for starting a new conversation.',
            supportsVariables: false
          }
        ],
        sampleOutputKeys: [
          { key: 'messageId', label: 'Message ID', example: 'wamid.HBgLMTU1NTEyMzQ1Njc=' },
          { key: 'to', label: 'Recipient', example: '+15551234567' },
          { key: 'ok', label: 'Delivered', example: 'true' }
        ]
      }
    ]
  },
  {
    id: 'gmail',
    name: 'Gmail',
    icon: 'Mail',
    category: 'Messaging',
    description: 'Watch new emails and send replies using your connected Google account.',
    accent: 'maroon',
    credentialType: 'oauth',
    legacyNodeType: 'notification',
    triggers: [
      {
        id: 'new_email',
        label: 'New Email Received',
        description: 'Check your connected Gmail inbox for matching recent messages.',
        kind: 'trigger',
        fields: [
          {
            key: 'query',
            label: 'Search Filter (optional)',
            type: 'text',
            required: false,
            placeholder: 'is:unread label:INBOX',
            helpText: 'Uses standard Gmail search filters (leave blank for latest emails).',
            defaultValue: 'in:inbox',
            supportsVariables: false
          },
          {
            key: 'maxResults',
            label: 'Max Messages to Fetch',
            type: 'number',
            required: false,
            placeholder: '5',
            defaultValue: 5,
            helpText: 'Fetch up to 10 recent messages per check.',
            supportsVariables: false
          }
        ],
        sampleOutputKeys: [
          { key: 'subject', label: 'Subject', example: 'Question about pricing' },
          { key: 'from', label: 'Sender', example: 'alex@company.com' },
          { key: 'snippet', label: 'Snippet', example: 'Hi, can we schedule a quick call?' }
        ]
      }
    ],
    actions: [
      {
        id: 'send_gmail',
        label: 'Send Gmail Message',
        description: 'Send an email directly from your connected Gmail account (asks for confirmation first).',
        kind: 'action',
        fields: [
          {
            key: 'to',
            label: 'To',
            type: 'text',
            required: true,
            placeholder: 'recipient@example.com',
            helpText: 'Recipient email address.',
            supportsVariables: true
          },
          {
            key: 'subject',
            label: 'Subject',
            type: 'text',
            required: true,
            placeholder: 'Update on your request',
            helpText: 'Short email subject line.',
            supportsVariables: true
          },
          {
            key: 'body',
            label: 'Email Body',
            type: 'longText',
            required: true,
            placeholder: 'Hi there,\n\n{{step1.body}}',
            helpText: 'Message body sent as plain text.',
            supportsVariables: true
          }
        ],
        sampleOutputKeys: [
          { key: 'id', label: 'Gmail Message ID', example: '193a8b7c6d5e4f' },
          { key: 'ok', label: 'Sent', example: 'true' }
        ]
      }
    ]
  },
  {
    id: 'google_sheets',
    name: 'Google Sheets',
    icon: 'Table',
    category: 'Data',
    description: 'Read rows, look up leads, and append data to your Google Spreadsheets.',
    accent: 'forest',
    credentialType: 'oauth',
    legacyNodeType: 'action',
    triggers: [
      {
        id: 'row_added',
        label: 'Read Sheet Rows',
        description: 'Read rows from a spreadsheet tab using your connected Google account.',
        kind: 'trigger',
        fields: [
          {
            key: 'spreadsheetId',
            label: 'Spreadsheet ID',
            type: 'text',
            required: true,
            placeholder: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
            helpText: 'Copy the ID from your Google Sheet URL between /d/ and /edit.',
            supportsVariables: false
          },
          {
            key: 'range',
            label: 'Tab & Range',
            type: 'text',
            required: true,
            placeholder: 'Leads!A1:D20',
            helpText: 'Enter the exact tab name and cell range (use Fetch tabs after connecting).',
            supportsVariables: false
          }
        ],
        sampleOutputKeys: [
          { key: 'values', label: 'Rows Array', example: '[["Name", "Email"], ["Maya", "maya@example.com"]]' },
          { key: 'range', label: 'Range Read', example: 'Leads!A1:D20' }
        ]
      }
    ],
    actions: [
      {
        id: 'append_row',
        label: 'Append Row',
        description: 'Add a new row to a Google Sheet tab (asks for confirmation first).',
        kind: 'action',
        fields: [
          {
            key: 'spreadsheetId',
            label: 'Spreadsheet ID',
            type: 'text',
            required: true,
            placeholder: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
            helpText: 'Copy the ID from your Google Sheet URL between /d/ and /edit.',
            supportsVariables: false
          },
          {
            key: 'sheetName',
            label: 'Sheet Tab Name',
            type: 'text',
            required: true,
            placeholder: 'Leads',
            helpText: 'Exact tab name inside the spreadsheet.',
            supportsVariables: false
          },
          {
            key: 'rowValues',
            label: 'Row Values (comma-separated)',
            type: 'longText',
            required: true,
            placeholder: 'Maya Patel, maya@example.com, {{step1.body}}',
            helpText: 'Values separated by commas become columns A, B, C, etc.',
            supportsVariables: true
          }
        ],
        sampleOutputKeys: [
          { key: 'updatedRange', label: 'Updated Range', example: 'Leads!A12:C12' },
          { key: 'updatedRows', label: 'Rows Added', example: '1' },
          { key: 'ok', label: 'Added', example: 'true' }
        ]
      }
    ]
  }
];

export function getAppById(appId?: string): AppDefinition | undefined {
  if (!appId) return undefined;
  return APP_CATALOG.find((a) => a.id === appId);
}

export function getActionById(
  app: AppDefinition | undefined,
  actionId?: string
): AppActionDefinition | undefined {
  if (!app) return undefined;
  const all = [...app.triggers, ...app.actions];
  if (!actionId) return all[0];
  return all.find((act) => act.id === actionId) || all[0];
}

export function getAllAppActions(app: AppDefinition): AppActionDefinition[] {
  return [...app.triggers, ...app.actions];
}

export function isTriggerAction(app?: AppDefinition, actionId?: string): boolean {
  if (!app) return false;
  const action = getActionById(app, actionId);
  return action?.kind === 'trigger';
}

export function buildDefaultConfig(action: AppActionDefinition): Record<string, any> {
  const cfg: Record<string, any> = {};
  for (const f of action.fields) {
    if (f.defaultValue !== undefined) {
      cfg[f.key] = f.defaultValue;
    } else if (f.type === 'toggle') {
      cfg[f.key] = false;
    } else if (f.type === 'number') {
      cfg[f.key] = '';
    } else {
      cfg[f.key] = '';
    }
  }
  return cfg;
}

export interface StepValidationResult {
  isValid: boolean;
  errors: Record<string, string>;
  connectionError?: string;
}

/**
 * Validates a workflow step's configuration against its catalog schema.
 * Returns field-level error strings so UI components can display inline hints
 * and canvas nodes can show a green check or amber warning badge.
 */
export function validateStepConfig(
  app: AppDefinition | undefined,
  action: AppActionDefinition | undefined,
  config: Record<string, any> = {},
  connectionId?: string | null
): StepValidationResult {
  if (!app || !action) {
    return { isValid: true, errors: {} };
  }

  const errors: Record<string, string> = {};
  let connectionError: string | undefined;

  if (app.credentialType !== 'none' && app.credentialType !== 'oauth' && !connectionId) {
    connectionError = `Choose a ${app.name} connection or add a new one.`;
  }

  for (const field of action.fields) {
    const raw = config[field.key];
    const strVal = raw === undefined || raw === null ? '' : String(raw).trim();

    if (field.required) {
      if (field.type === 'toggle') {
        // toggles are always defined booleans
      } else if (strVal.length === 0) {
        errors[field.key] = `${field.label} is required.`;
        continue;
      }
    }

    if (strVal.length === 0) continue;

    if (field.type === 'number' && Number.isNaN(Number(strVal))) {
      errors[field.key] = `${field.label} must be a valid number.`;
    } else if (field.type === 'json') {
      // Allow template variables like {{step1.body}} inside JSON strings cleanly by replacing with placeholder for syntax check
      const checkStr = strVal.replace(/\{\{[^}]+\}\}/g, '"__var__"');
      try {
        JSON.parse(checkStr);
      } catch {
        errors[field.key] = `${field.label} must be valid JSON.`;
      }
    } else if (field.key === 'url' && !strVal.includes('{{') && !/^https?:\/\/.+/i.test(strVal)) {
      errors[field.key] = 'URL should start with https:// or http://.';
    } else if (field.key === 'to' && !strVal.includes('{{')) {
      const addresses = strVal.split(',').map((s) => s.trim()).filter(Boolean);
      const invalid = addresses.find((addr) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr));
      if (invalid) {
        errors[field.key] = `"${invalid}" doesn't look like a valid email address.`;
      }
    }
  }

  const isValid = Object.keys(errors).length === 0 && !connectionError;
  return { isValid, errors, connectionError };
}

/**
 * Generates a realistic mocked JSON preview output for "Test this step".
 * Never includes real secrets.
 */
export function generateMockStepOutput(
  app: AppDefinition,
  action: AppActionDefinition,
  config: Record<string, any> = {}
): Record<string, any> {
  const now = new Date().toISOString();

  switch (app.id) {
    case 'webhook':
      return {
        mocked: true,
        method: config.method || 'POST',
        path: config.path || '/hooks/incoming',
        receivedAt: now,
        headers: { 'content-type': 'application/json', 'user-agent': 'Arvify-Test/1.0' },
        body: {
          name: 'Maya Patel',
          email: 'maya@example.com',
          message: 'Hi, I would like help tracking my recent order.'
        }
      };
    case 'schedule':
      return {
        mocked: true,
        frequency: config.frequency || 'daily',
        interval: config.interval || null,
        timeOfDay: config.timeOfDay || '09:00',
        timezone: config.timezone || 'UTC',
        runAt: now
      };
    case 'http':
      return {
        mocked: true,
        status: 200,
        statusText: 'OK',
        request: {
          method: config.method || 'GET',
          url: config.url || 'https://api.example.com/v1/orders'
        },
        headers: { 'content-type': 'application/json' },
        body: { ok: true, id: 'ord_1048', syncedAt: now }
      };
    case 'telegram':
      return {
        mocked: true,
        ok: true,
        messageId: 4821,
        chatId: config.chatId || '@demo_channel',
        parseMode: config.parseMode || 'HTML',
        textPreview: String(config.text || '').slice(0, 120),
        sentAt: now
      };
    case 'email':
      return {
        mocked: true,
        ok: true,
        messageId: `<mock_${Date.now()}@arvify.local>`,
        accepted: config.to ? String(config.to).split(',').map((s) => s.trim()) : ['customer@example.com'],
        subject: config.subject || 'Sample Subject',
        sentAt: now
      };
    case 'slack':
      return {
        mocked: true,
        ok: true,
        channel: config.channel || '#general',
        username: config.username || 'Arvify Bot',
        ts: `${Math.floor(Date.now() / 1000)}.001200`,
        textPreview: String(config.text || '').slice(0, 120)
      };
    case 'ai_step':
      return {
        mocked: true,
        assistantId: config.assistantId || 'selected_assistant',
        output: 'Here is a sample reply drafted by your AI assistant based on the input message.',
        summary: 'Sample summary: request understood and ready for follow-up.',
        confidence: 0.94,
        generatedAt: now
      };
    case 'whatsapp':
      return {
        mocked: true,
        ok: true,
        messageId: 'wamid.HBgLMTU1NTEyMzQ1Njc=',
        phoneNumberId: config.phoneNumberId || '104928172635490',
        to: config.to || '+15551234567',
        templateName: config.templateName || null,
        textPreview: String(config.message || '').slice(0, 120),
        sentAt: now
      };
    case 'gmail':
      return action.kind === 'trigger'
        ? {
            mocked: true,
            query: config.query || 'in:inbox',
            messages: [
              {
                id: '193a8b7c6d5e4f',
                subject: 'Question about pricing',
                from: 'alex@company.com',
                snippet: 'Hi, can we schedule a quick demo this week?'
              }
            ]
          }
        : {
            mocked: true,
            ok: true,
            id: `mock_gmail_${Date.now()}`,
            to: config.to || 'recipient@example.com',
            subject: config.subject || 'Update on your request',
            sentAt: now
          };
    case 'google_sheets':
      return action.kind === 'trigger'
        ? {
            mocked: true,
            spreadsheetId: config.spreadsheetId || 'demo_sheet_id',
            range: config.range || 'Leads!A1:C3',
            values: [
              ['Name', 'Email', 'Status'],
              ['Maya Patel', 'maya@example.com', 'New']
            ]
          }
        : {
            mocked: true,
            ok: true,
            spreadsheetId: config.spreadsheetId || 'demo_sheet_id',
            updatedRange: `${config.sheetName || 'Sheet'}!A12:C12`,
            updatedRows: 1,
            valuesAdded: String(config.rowValues || '')
              .split(',')
              .map((s) => s.trim())
          };
    default:
      return {
        mocked: true,
        appId: app.id,
        actionId: action.id,
        ok: true,
        timestamp: now
      };
  }
}

/**
 * Infer a matching catalog appId from legacy WorkflowNode types when opening older workflows.
 */
export function inferAppIdFromLegacyType(type?: string): string | undefined {
  switch (type) {
    case 'webhook':
      return 'webhook';
    case 'schedule':
      return 'schedule';
    case 'http':
    case 'http_request':
      return 'http';
    case 'ai_agent':
      return 'ai_step';
    default:
      return undefined;
  }
}
