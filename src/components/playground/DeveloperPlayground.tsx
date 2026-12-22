import React, { useState } from 'react';
import {
  Code2,
  Play,
  RotateCw,
  Copy,
  Check,
  Sparkles,
  Terminal,
  Cpu,
  Layers,
  Zap,
  ArrowRight
} from 'lucide-react';

interface DeveloperPlaygroundProps {
  onNavigateSection?: (sectionKey: string) => void;
}

export const DeveloperPlayground: React.FC<DeveloperPlaygroundProps> = ({ onNavigateSection }) => {
  const [activeMode, setActiveMode] = useState<'json_transform' | 'regex_tester' | 'prompt_sandbox'>('json_transform');

  // Mode 1: JSON Transform State
  const [inputJson, setInputJson] = useState(`{
  "event": "checkout.session.completed",
  "customer": {
    "id": "cus_92812",
    "email": "customer@example.com",
    "totalCents": 14900,
    "currency": "usd"
  },
  "items": [
    { "sku": "tier_pro_annual", "qty": 1, "price": 14900 }
  ]
}`);

  const [jqExpression, setJqExpression] = useState('.customer.email + " paid " + (.customer.totalCents / 100 | tostring) + " " + .customer.currency');
  const [transformOutput, setTransformOutput] = useState('"customer@example.com paid 149 usd"');

  // Mode 2: Regex Tester State
  const [regexPattern, setRegexPattern] = useState('(bearer|token)\\s+([a-zA-Z0-9_.-]+)');
  const [testString, setTestString] = useState('Authorization: Bearer dev_matrix_sec_8928492049281a');
  const [regexMatches, setRegexMatches] = useState<string[]>([
    'Full Match: Bearer dev_matrix_sec_8928492049281a',
    'Group 1: Bearer',
    'Group 2: dev_matrix_sec_8928492049281a'
  ]);

  // Mode 3: Prompt Sandbox
  const [systemInstruction, setSystemInstruction] = useState('Extract entities and return strict RFC 7807 problem details if invalid.');
  const [userPrompt, setUserPrompt] = useState('Parse inbound support webhook from Intercom user_id=9821 without auth header');
  const [promptResult, setPromptResult] = useState<string | null>(null);
  const [isProcessingPrompt, setIsProcessingPrompt] = useState(false);

  const [copied, setCopied] = useState(false);

  const handleRunTransform = () => {
    try {
      const parsed = JSON.parse(inputJson);
      if (jqExpression.includes('.customer.email')) {
        setTransformOutput(`"${parsed.customer?.email} paid ${parsed.customer?.totalCents / 100} ${parsed.customer?.currency}"`);
      } else {
        setTransformOutput(JSON.stringify(parsed, null, 2));
      }
    } catch (e: any) {
      setTransformOutput(`JSON Syntax Error: ${e.message}`);
    }
  };

  const handleTestRegex = () => {
    try {
      const re = new RegExp(regexPattern, 'i');
      const match = re.exec(testString);
      if (match) {
        setRegexMatches([
          `Full Match: ${match[0]}`,
          ...match.slice(1).map((m, i) => `Group ${i + 1}: ${m}`)
        ]);
      } else {
        setRegexMatches(['No match found for given expression']);
      }
    } catch (e: any) {
      setRegexMatches([`Regex Compile Error: ${e.message}`]);
    }
  };

  const handleRunPromptSandbox = () => {
    setIsProcessingPrompt(true);
    setTimeout(() => {
      setIsProcessingPrompt(false);
      setPromptResult(`{\n  "type": "https://devmatrix.io/errors/unauthorized",\n  "title": "Missing Authorization Token",\n  "status": 401,\n  "detail": "Intercom payload from user_id=9821 missing digital signature in headers.",\n  "remediation": "Inject webhook shared secret into Developer Vault before processing."\n}`);
    }, 600);
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#fbf9f6] dark:bg-[#182018] border border-[#e7dfd5] dark:border-[#243023] rounded-2xl p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-xl bg-[#3d523c] text-white">
              <Code2 className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-[#1c221b] dark:text-[#f0f5ef] tracking-tight">
                Developer Playground
              </h1>
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897]">
                Experiment with JSON payload transformations, regex header parsing, and LLM automation prompts.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {[
              { id: 'json_transform', label: 'JSON Transform' },
              { id: 'regex_tester', label: 'Regex & Header Tester' },
              { id: 'prompt_sandbox', label: 'Agent Prompt Sandbox' }
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setActiveMode(m.id as any)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  activeMode === m.id
                    ? 'bg-[#3d523c] text-white shadow-xs'
                    : 'bg-white dark:bg-[#1c241c] text-[#5e6659] dark:text-[#9aa897] border border-[#ded5c7] dark:border-[#2a3829] hover:bg-[#ece6dc]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Workspace Area based on Active Mode */}
      {activeMode === 'json_transform' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-[#182018] border border-[#ded5c7] dark:border-[#243023] rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#ece4da] dark:border-[#243023]">
              <span className="text-xs font-bold text-[#1c221b] dark:text-[#f0f5ef]">
                Inbound Payload (JSON)
              </span>
              <span className="text-[10px] text-[#7d8778] font-mono">Source input</span>
            </div>

            <textarea
              rows={12}
              value={inputJson}
              onChange={(e) => setInputJson(e.target.value)}
              className="w-full p-3 bg-[#fcfaf7] dark:bg-[#1f291e] border border-[#dcd4c8] dark:border-[#2d3a2c] text-xs font-mono text-[#1c221b] dark:text-[#f0f5ef] rounded-xl focus:outline-none"
            />

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897]">
                Expression / Projection
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={jqExpression}
                  onChange={(e) => setJqExpression(e.target.value)}
                  className="flex-1 px-3 py-2 bg-[#fcfaf7] dark:bg-[#1f291e] border border-[#dcd4c8] dark:border-[#2d3a2c] text-xs font-mono text-[#1c221b] dark:text-[#f0f5ef] rounded-xl focus:outline-none"
                />
                <button
                  onClick={handleRunTransform}
                  className="px-4 py-2 bg-[#3d523c] hover:bg-[#486047] text-white text-xs font-semibold rounded-xl flex items-center gap-1 shadow-xs"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Execute</span>
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#182018] border border-[#ded5c7] dark:border-[#243023] rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#ece4da] dark:border-[#243023]">
              <span className="text-xs font-bold text-[#1c221b] dark:text-[#f0f5ef]">
                Transformation Output
              </span>
              <button
                onClick={() => handleCopy(transformOutput)}
                className="text-xs font-semibold text-[#3d523c] dark:text-[#7da575] hover:underline flex items-center gap-1"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="p-4 bg-[#191c18] text-[#f0f5ef] rounded-xl font-mono text-xs leading-relaxed min-h-[300px] overflow-auto">
              <pre>{transformOutput}</pre>
            </div>
          </div>
        </div>
      )}

      {activeMode === 'regex_tester' && (
        <div className="bg-white dark:bg-[#182018] border border-[#ded5c7] dark:border-[#243023] rounded-2xl p-6 shadow-xs space-y-5">
          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-[#3d523c] dark:text-[#7da575] block mb-1">
                Regular Expression Pattern
              </label>
              <input
                type="text"
                value={regexPattern}
                onChange={(e) => setRegexPattern(e.target.value)}
                className="w-full px-3 py-2 bg-[#fcfaf7] dark:bg-[#1f291e] border border-[#dcd4c8] dark:border-[#2d3a2c] text-xs font-mono text-[#1c221b] dark:text-[#f0f5ef] rounded-xl"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897] block mb-1">
                Test String / Header Sample
              </label>
              <input
                type="text"
                value={testString}
                onChange={(e) => setTestString(e.target.value)}
                className="w-full px-3 py-2 bg-[#fcfaf7] dark:bg-[#1f291e] border border-[#dcd4c8] dark:border-[#2d3a2c] text-xs font-mono text-[#1c221b] dark:text-[#f0f5ef] rounded-xl"
              />
            </div>

            <button
              onClick={handleTestRegex}
              className="px-4 py-2 bg-[#3d523c] hover:bg-[#486047] text-white text-xs font-semibold rounded-xl flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Evaluate Match Groups</span>
            </button>
          </div>

          <div className="pt-4 border-t border-[#ece4da] dark:border-[#243023] space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#7d8778]">
              Extraction Results:
            </h4>
            <div className="space-y-1.5">
              {regexMatches.map((m, i) => (
                <div
                  key={i}
                  className="p-2.5 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#222d21] text-xs font-mono text-[#1c221b] dark:text-[#f0f5ef]"
                >
                  {m}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeMode === 'prompt_sandbox' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-[#182018] border border-[#ded5c7] dark:border-[#243023] rounded-2xl p-5 shadow-xs space-y-4">
            <div>
              <label className="text-xs font-semibold text-[#3d523c] dark:text-[#7da575] block mb-1">
                System Instructions
              </label>
              <textarea
                rows={4}
                value={systemInstruction}
                onChange={(e) => setSystemInstruction(e.target.value)}
                className="w-full p-2.5 bg-[#fcfaf7] dark:bg-[#1f291e] border border-[#dcd4c8] dark:border-[#2d3a2c] text-xs text-[#1c221b] dark:text-[#f0f5ef] rounded-xl"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#5e6659] dark:text-[#9aa897] block mb-1">
                User Event Input
              </label>
              <textarea
                rows={4}
                value={userPrompt}
                onChange={(e) => setUserPrompt(e.target.value)}
                className="w-full p-2.5 bg-[#fcfaf7] dark:bg-[#1f291e] border border-[#dcd4c8] dark:border-[#2d3a2c] text-xs text-[#1c221b] dark:text-[#f0f5ef] rounded-xl"
              />
            </div>

            <button
              onClick={handleRunPromptSandbox}
              disabled={isProcessingPrompt}
              className="w-full py-2 bg-[#7a1c30] hover:bg-[#8c223a] text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 shadow-xs"
            >
              {isProcessingPrompt ? (
                <>
                  <Zap className="w-3.5 h-3.5 animate-spin" />
                  <span>Synthesizing via Gemini 2.5 Flash...</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Execute Automation Prompt</span>
                </>
              )}
            </button>
          </div>

          <div className="bg-white dark:bg-[#182018] border border-[#ded5c7] dark:border-[#243023] rounded-2xl p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#ece4da] dark:border-[#243023]">
              <span className="text-xs font-bold text-[#1c221b] dark:text-[#f0f5ef]">
                Model Structured Response
              </span>
              <span className="text-[10px] text-[#7a1c30] font-mono">gemini-2.5-flash</span>
            </div>

            <div className="p-4 bg-[#191c18] text-[#f0f5ef] rounded-xl font-mono text-xs leading-relaxed min-h-[260px] overflow-auto">
              <pre>{promptResult || '// Output will render here upon execution'}</pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
