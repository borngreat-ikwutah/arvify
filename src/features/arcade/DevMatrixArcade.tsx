import React, { useState } from 'react';
import {
  Gamepad2,
  Trophy,
  Flame,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
  Award,
  Zap,
  Code2,
  Bug,
  Search,
  Workflow,
  HelpCircle,
  Puzzle,
  ChevronRight,
  RotateCcw,
  Star,
  Users
} from 'lucide-react';
import { ArcadeChallenge, ArcadeGameType, PlayerStats, LeaderboardEntry } from '../../shared/types/index';

interface DevMatrixArcadeProps {
  currentUserName?: string;
  onRewardXP?: (xp: number, challengeId: string) => void;
}

export const DevMatrixArcade: React.FC<DevMatrixArcadeProps> = ({
  currentUserName = 'Alex Rivera',
  onRewardXP
}) => {
  // Active game view: 'catalog' | 'game'
  const [activeGameType, setActiveGameType] = useState<ArcadeGameType | 'all'>('all');
  const [selectedChallenge, setSelectedChallenge] = useState<ArcadeChallenge | null>(null);

  // Gameplay state
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswerSubmitted, setIsAnswerSubmitted] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);

  // Player Gamification Progress (persisted in session)
  const [playerStats, setPlayerStats] = useState<PlayerStats>({
    xp: 680,
    level: 4,
    rankTitle: 'Workflow Architect',
    completedChallengesCount: 7,
    dailyStreak: 3,
    completedChallengeIds: ['bug_1', 'trivia_1'],
    badges: [
      { id: 'b_1', name: 'First Bug Hunt', description: 'Solved first syntax anomaly', icon: '🐛', unlockedAt: '2026-02-01' },
      { id: 'b_2', name: 'API sleuth', description: 'Diagnosed 401 token expiration', icon: '🔍', unlockedAt: '2026-02-03' },
      { id: 'b_3', name: 'Streak 3-Day', description: 'Completed daily challenge 3 days in a row', icon: '🔥', unlockedAt: '2026-02-05' }
    ]
  });

  // Leaderboard data
  const [leaderboard] = useState<LeaderboardEntry[]>([
    { rank: 1, userId: 'u_1', name: 'Elena Rostova', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80', xp: 2450, level: 12, badgeCount: 9 },
    { rank: 2, userId: 'u_2', name: 'Marcus Chen', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80', xp: 1980, level: 10, badgeCount: 7 },
    { rank: 3, userId: 'u_3', name: 'Sophia Taylor', avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80', xp: 1420, level: 7, badgeCount: 5 },
    { rank: 4, userId: 'usr_curr', name: currentUserName, avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80', xp: 680, level: 4, badgeCount: 3 }
  ]);

  // Curated Challenges across the 6 game types
  const [challenges] = useState<ArcadeChallenge[]>([
    {
      id: 'bug_1',
      type: 'bug_hunt',
      title: 'Missing Await in Async Token Refresh',
      description: 'Identify the flaw in the OAuth client token renewal method.',
      difficulty: 'Intermediate',
      xpReward: 120,
      timeLimitSeconds: 60,
      category: 'Security & Auth',
      tags: ['typescript', 'async-await', 'oauth'],
      questionOrPrompt: 'Why does the following token refresh function return undefined in production?',
      codeSnippet: `async function getValidBearerToken(client: OAuthClient) {\n  if (client.isExpired()) {\n    const refreshed = client.refreshToken(); // <-- Bug here\n    return refreshed.accessToken;\n  }\n  return client.cachedToken;\n}`,
      options: [
        'The method needs "await client.refreshToken()" because refreshToken returns a Promise.',
        'OAuthClient class cannot have asynchronous methods in TypeScript.',
        'Variable refreshed is declared as const instead of let.',
        'Bearer prefix is missing from the return statement.'
      ],
      correctAnswerIndex: 0,
      explanation: 'client.refreshToken() is an asynchronous call returning a Promise. Without "await", refreshed is a pending Promise rather than the resolved token object.'
    },
    {
      id: 'trivia_1',
      type: 'code_trivia',
      title: 'Idempotency in Webhook Handlers',
      description: 'Test your understanding of safe distributed event ingestion.',
      difficulty: 'Beginner',
      xpReward: 80,
      category: 'API Engineering',
      tags: ['webhooks', 'architecture', 'http'],
      questionOrPrompt: 'What is the primary purpose of an Idempotency Key in payment and automation webhooks?',
      options: [
        'To encrypt the payload with symmetric AES keys.',
        'To prevent duplicate execution and double-billing when retrying failed requests.',
        'To automatically route traffic to the nearest geographic edge node.',
        'To compress the JSON body over WebSocket channels.'
      ],
      correctAnswerIndex: 1,
      explanation: 'Idempotency keys guarantee that repeating the same request with identical parameters produces the same side-effect exactly once, preventing double charges.'
    },
    {
      id: 'json_1',
      type: 'json_puzzle',
      title: 'Unescaped Characters in n8n Node Config',
      description: 'Diagnose and fix syntax errors in workflow JSON payloads.',
      difficulty: 'Beginner',
      xpReward: 90,
      category: 'Data Structures',
      tags: ['json', 'syntax', 'n8n'],
      questionOrPrompt: 'Which line in the following JSON snippet causes a SyntaxError: Unexpected token?',
      codeSnippet: `{\n  "workflowId": "wf_prod_01",\n  "active": true,\n  "retryCount": 3,\n  "notes": "Ensure "strict" mode is on",\n  "tags": ["stripe", "billing"]\n}`,
      options: [
        'Line 2: Boolean value must be enclosed in quotes.',
        'Line 4: Double quotes inside "notes" must be escaped as \\"strict\\".',
        'Line 5: Trailing bracket is invalid in JSON arrays.',
        'Line 3: Number must have decimal precision.'
      ],
      correctAnswerIndex: 1,
      explanation: 'Unescaped inner quotes inside string literals break JSON parsers. They must be escaped as \\"strict\\".'
    },
    {
      id: 'api_1',
      type: 'api_detective',
      title: 'Mysterious HTTP 429 Too Many Requests',
      description: 'Investigate header rate limits and backoff algorithms.',
      difficulty: 'Advanced',
      xpReward: 150,
      category: 'API Engineering',
      tags: ['rate-limit', 'http', 'debugging'],
      questionOrPrompt: 'An upstream provider sends: HTTP 429 with header "Retry-After: 30". How should your automation handler respond?',
      options: [
        'Immediately retry with exponential parallel threads.',
        'Pause execution for 30 seconds before retrying the failed request.',
        'Discard the payload and report an unrecoverable failure.',
        'Switch method from POST to GET.'
      ],
      correctAnswerIndex: 1,
      explanation: 'HTTP 429 with a Retry-After header indicates the client has exceeded rate quotas. Waiting the specified 30 seconds ensures the subsequent attempt succeeds.'
    },
    {
      id: 'workflow_1',
      type: 'workflow_builder',
      title: 'Secure Lead Ingestion Pipeline',
      description: 'Arrange automation nodes in optimal sequential topology.',
      difficulty: 'Intermediate',
      xpReward: 140,
      category: 'Automations',
      tags: ['n8n', 'workflow', 'security'],
      questionOrPrompt: 'What is the most secure and robust node sequence for handling incoming customer leads from a public webhook?',
      options: [
        'Webhook Inbound → Decrypt Vault Secret → Deduplicate CRM Entry → Send Notification',
        'Send Notification → Deduplicate CRM Entry → Webhook Inbound',
        'Webhook Inbound → Store Raw Plaintext in Public Database → Decrypt',
        'Deduplicate CRM Entry → Webhook Inbound → Send Notification'
      ],
      correctAnswerIndex: 0,
      explanation: 'Safe workflows first capture and authenticate the webhook event, resolve credentials securely, check for duplicates, and then trigger outbound notifications.'
    },
    {
      id: 'logic_1',
      type: 'logic_challenge',
      title: 'Exponential Backoff with Jitter',
      description: 'Calculate retry backoff intervals to prevent thundering herds.',
      difficulty: 'Advanced',
      xpReward: 160,
      category: 'Algorithms',
      tags: ['algorithms', 'jitter', 'distributed-systems'],
      questionOrPrompt: 'Why is randomized "jitter" added to exponential retry intervals in distributed microservices?',
      options: [
        'To speed up CPU clock cycles.',
        'To prevent thousands of retrying clients from hammering the server at the exact same second (thundering herd).',
        'To encrypt network headers during transit.',
        'To randomize SQL primary keys.'
      ],
      correctAnswerIndex: 1,
      explanation: 'Without jitter, all failed clients retry at the identical interval (e.g. exactly 2s, 4s, 8s), causing repeated traffic spikes called the thundering herd problem.'
    }
  ]);

  const handleStartChallenge = (ch: ArcadeChallenge) => {
    setSelectedChallenge(ch);
    setSelectedOption(null);
    setIsAnswerSubmitted(false);
    setIsCorrect(false);
  };

  const handleSubmitAnswer = () => {
    if (selectedOption === null || !selectedChallenge) return;

    const correct = selectedOption === selectedChallenge.correctAnswerIndex;
    setIsCorrect(correct);
    setIsAnswerSubmitted(true);

    if (correct && !playerStats.completedChallengeIds.includes(selectedChallenge.id)) {
      const earnedXP = selectedChallenge.xpReward;
      const newTotalXP = playerStats.xp + earnedXP;
      const newLevel = Math.floor(newTotalXP / 200) + 1;

      setPlayerStats((prev) => ({
        ...prev,
        xp: newTotalXP,
        level: newLevel,
        completedChallengesCount: prev.completedChallengesCount + 1,
        completedChallengeIds: [...prev.completedChallengeIds, selectedChallenge.id]
      }));

      if (onRewardXP) {
        onRewardXP(earnedXP, selectedChallenge.id);
      }
    }
  };

  const gameTypeLabels: Record<string, { label: string; icon: any }> = {
    all: { label: 'All Challenges', icon: Gamepad2 },
    bug_hunt: { label: 'Bug Hunt', icon: Bug },
    code_trivia: { label: 'Code Trivia', icon: HelpCircle },
    json_puzzle: { label: 'JSON Puzzle', icon: Puzzle },
    api_detective: { label: 'API Detective', icon: Search },
    workflow_builder: { label: 'Workflow Builder', icon: Workflow },
    logic_challenge: { label: 'Logic Challenge', icon: Zap }
  };

  const filteredChallenges = challenges.filter(
    (c) => activeGameType === 'all' || c.type === activeGameType
  );

  return (
    <div className="space-y-6 font-sans">
      {/* 1. Header & Player Stats Banner */}
      <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-3xl p-6 shadow-xs transition-colors">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-13 h-13 rounded-2xl bg-[#edf3ec] dark:bg-[#202d1f] border border-[#cdddc9] dark:border-[#384936] text-[#3d523c] dark:text-[#7da575] flex items-center justify-center shadow-xs shrink-0">
              <Gamepad2 className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-[#191c18] dark:text-[#f0f5ef] tracking-tight">
                  Arvify Arcade
                </h2>
                <span className="text-[11px] font-semibold text-[#3d523c] dark:text-[#7da575] bg-[#edf3ec] dark:bg-[#202d1f] px-2.5 py-0.5 rounded-full">
                  Interactive Developer Challenges
                </span>
              </div>
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-0.5 leading-relaxed">
                Level up your engineering skills with Bug Hunts, API investigations, JSON repairs, and workflow builder puzzles.
              </p>
            </div>
          </div>

          {/* Gamification Badges & Level Stacks */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#263325]">
              <Trophy className="w-4 h-4 text-[#7a1c30] dark:text-[#f092a8]" />
              <div>
                <span className="text-[10px] text-[#7d8778] dark:text-[#889885] block uppercase font-bold">Level {playerStats.level}</span>
                <span className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef]">{playerStats.xp} XP</span>
              </div>
            </div>

            <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#263325]">
              <Flame className="w-4 h-4 text-[#e06c28]" />
              <div>
                <span className="text-[10px] text-[#7d8778] dark:text-[#889885] block uppercase font-bold">Daily Streak</span>
                <span className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef]">{playerStats.dailyStreak} Days</span>
              </div>
            </div>
          </div>
        </div>

        {/* Progress Bar towards next level */}
        <div className="mt-5 pt-4 border-t border-[#ece6dc] dark:border-[#263325] space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#5e6659] dark:text-[#9aa897]">
            <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef]">{playerStats.rankTitle}</span>
            <span>{playerStats.xp % 200} / 200 XP to Level {playerStats.level + 1}</span>
          </div>
          <div className="w-full bg-[#f4f0e8] dark:bg-[#141b14] h-2 rounded-full overflow-hidden">
            <div
              className="bg-[#3d523c] h-2 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, ((playerStats.xp % 200) / 200) * 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Main Grid: Challenge Arena + Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Challenge Arena / Active Game (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {/* Game Category Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(['all', 'bug_hunt', 'code_trivia', 'json_puzzle', 'api_detective', 'workflow_builder', 'logic_challenge'] as const).map((type) => {
              const info = gameTypeLabels[type];
              const Icon = info.icon;
              const isActive = activeGameType === type;

              return (
                <button
                  key={type}
                  onClick={() => {
                    setActiveGameType(type);
                    setSelectedChallenge(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-all ${
                    isActive
                      ? 'bg-[#3d523c] text-white shadow-xs'
                      : 'bg-white dark:bg-[#1a221a] text-[#5e6659] dark:text-[#9aa897] hover:bg-[#ede7dd] border border-[#e7dfd5] dark:border-[#2b382a]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{info.label}</span>
                </button>
              );
            })}
          </div>

          {/* Active Challenge Gameplay Mode */}
          {selectedChallenge ? (
            <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-3xl p-6 space-y-5 shadow-xs transition-colors">
              {/* Challenge Top Meta */}
              <div className="flex items-start justify-between gap-3 border-b border-[#ece6dc] dark:border-[#263325] pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#7a1c30] dark:text-[#f092a8] uppercase tracking-wider">
                      {selectedChallenge.type.replace('_', ' ')}
                    </span>
                    <span className="text-[10px] text-[#7d8778] dark:text-[#889885]">·</span>
                    <span className="text-[11px] font-semibold text-[#3d523c] dark:text-[#7da575]">
                      +{selectedChallenge.xpReward} XP
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#f6f2eb] dark:bg-[#202b20] text-[#5e6659] dark:text-[#9aa897] font-semibold">
                      {selectedChallenge.difficulty}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[#191c18] dark:text-[#f0f5ef] mt-1">
                    {selectedChallenge.title}
                  </h3>
                  <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-0.5">
                    {selectedChallenge.description}
                  </p>
                </div>

                <button
                  onClick={() => setSelectedChallenge(null)}
                  className="px-3 py-1.5 text-xs text-[#5e6659] hover:text-[#191c18] dark:hover:text-white rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#263325] shrink-0"
                >
                  Exit Challenge
                </button>
              </div>

              {/* Prompt & Code Display */}
              <div className="space-y-3">
                <p className="text-xs font-semibold text-[#191c18] dark:text-[#f0f5ef]">
                  {selectedChallenge.questionOrPrompt}
                </p>

                {selectedChallenge.codeSnippet && (
                  <pre className="bg-[#121712] text-[#e5ece3] border border-[#2b382a] rounded-2xl p-4 text-xs font-mono overflow-x-auto leading-relaxed">
                    {selectedChallenge.codeSnippet}
                  </pre>
                )}
              </div>

              {/* Options Selection */}
              <div className="space-y-2.5">
                {selectedChallenge.options?.map((opt, idx) => {
                  const isSelected = selectedOption === idx;
                  const isCorrectAnswer = idx === selectedChallenge.correctAnswerIndex;

                  let optionStyle = 'bg-[#faf8f5] dark:bg-[#141b14] border-[#ded5c7] dark:border-[#263325] text-[#191c18] dark:text-[#f0f5ef] hover:border-[#3d523c]';
                  if (isSelected && !isAnswerSubmitted) {
                    optionStyle = 'bg-[#edf3ec] dark:bg-[#202d1f] border-[#3d523c] dark:border-[#7da575] font-semibold text-[#191c18] dark:text-[#f0f5ef] shadow-xs';
                  } else if (isAnswerSubmitted) {
                    if (isCorrectAnswer) {
                      optionStyle = 'bg-[#edf3ec] dark:bg-[#1c291c] border-[#3d523c] text-[#3d523c] dark:text-[#7da575] font-bold';
                    } else if (isSelected && !isCorrectAnswer) {
                      optionStyle = 'bg-[#fbf3f5] dark:bg-[#351821] border-[#7a1c30] text-[#7a1c30] dark:text-[#f092a8]';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      disabled={isAnswerSubmitted}
                      onClick={() => setSelectedOption(idx)}
                      className={`w-full text-left p-3.5 rounded-2xl border text-xs transition-all flex items-start gap-3 ${optionStyle}`}
                    >
                      <span className="w-5 h-5 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span className="flex-1 leading-relaxed">{opt}</span>
                    </button>
                  );
                })}
              </div>

              {/* Action & Feedback Banner */}
              <div className="pt-2">
                {!isAnswerSubmitted ? (
                  <button
                    onClick={handleSubmitAnswer}
                    disabled={selectedOption === null}
                    className="w-full py-3 bg-[#7a1c30] hover:bg-[#8c223a] disabled:opacity-40 text-white font-semibold text-xs rounded-2xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <span>Submit Answer</span>
                  </button>
                ) : (
                  <div className="space-y-3">
                    <div
                      className={`p-4 rounded-2xl border text-xs flex items-start gap-3 ${
                        isCorrect
                          ? 'bg-[#edf3ec] dark:bg-[#1c291c] border-[#b8d4b3] dark:border-[#334d32] text-[#3d523c] dark:text-[#7da575]'
                          : 'bg-[#fbf3f5] dark:bg-[#351821] border-[#e2b0bc] dark:border-[#5f2937] text-[#7a1c30] dark:text-[#f092a8]'
                      }`}
                    >
                      {isCorrect ? (
                        <CheckCircle2 className="w-5 h-5 shrink-0 text-[#3d523c] dark:text-[#7da575]" />
                      ) : (
                        <XCircle className="w-5 h-5 shrink-0 text-[#7a1c30] dark:text-[#f092a8]" />
                      )}
                      <div className="space-y-1">
                        <h4 className="font-bold text-sm">
                          {isCorrect ? `Correct! +${selectedChallenge.xpReward} XP Earned` : 'Not quite right'}
                        </h4>
                        <p className="leading-relaxed opacity-95">{selectedChallenge.explanation}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => {
                          setSelectedOption(null);
                          setIsAnswerSubmitted(false);
                        }}
                        className="px-4 py-2 bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#263325] text-xs font-semibold rounded-xl text-[#5e6659] hover:text-[#191c18]"
                      >
                        Try Again
                      </button>

                      <button
                        onClick={() => setSelectedChallenge(null)}
                        className="px-4 py-2 bg-[#3d523c] hover:bg-[#466c40] text-white text-xs font-semibold rounded-xl shadow-xs"
                      >
                        Next Challenge →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Challenge Catalog Cards */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredChallenges.map((ch) => {
                const isCompleted = playerStats.completedChallengeIds.includes(ch.id);

                return (
                  <div
                    key={ch.id}
                    onClick={() => handleStartChallenge(ch)}
                    className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-3xl p-5 space-y-3 hover:border-[#3d523c] dark:hover:border-[#5b8753] transition-all cursor-pointer shadow-xs group"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] uppercase font-bold tracking-wider text-[#7a1c30] dark:text-[#f092a8]">
                          {ch.type.replace('_', ' ')}
                        </span>
                        <span className="text-[10px] text-[#7d8778]">·</span>
                        <span className="text-[10px] font-semibold text-[#3d523c] dark:text-[#7da575]">
                          +{ch.xpReward} XP
                        </span>
                      </div>

                      {isCompleted && (
                        <span className="flex items-center gap-1 text-[10px] font-semibold text-[#3d523c] dark:text-[#7da575] bg-[#edf3ec] dark:bg-[#202d1f] px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Solved</span>
                        </span>
                      )}
                    </div>

                    <div>
                      <h4 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef] group-hover:text-[#3d523c] dark:group-hover:text-[#7da575] transition-colors">
                        {ch.title}
                      </h4>
                      <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-1 line-clamp-2 leading-relaxed">
                        {ch.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#ece6dc] dark:border-[#263325] text-xs">
                      <span className="text-[10px] text-[#7d8778] font-medium">{ch.category}</span>
                      <span className="text-xs font-semibold text-[#7a1c30] dark:text-[#f092a8] group-hover:translate-x-0.5 transition-transform flex items-center gap-1">
                        <span>Play Challenge</span>
                        <ChevronRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Arcade Leaderboard & Badges (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Global Leaderboard Card */}
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-3xl p-5 space-y-4 shadow-xs transition-colors">
            <div className="flex items-center justify-between border-b border-[#ece6dc] dark:border-[#263325] pb-3">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#7a1c30] dark:text-[#f092a8]" />
                <h3 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">
                  Arcade Leaderboard
                </h3>
              </div>
              <span className="text-[10px] font-semibold text-[#3d523c] dark:text-[#7da575] bg-[#edf3ec] dark:bg-[#202d1f] px-2 py-0.5 rounded-full">
                Weekly Season 4
              </span>
            </div>

            <div className="space-y-2">
              {leaderboard.map((entry) => (
                <div
                  key={entry.userId}
                  className={`p-2.5 rounded-2xl flex items-center justify-between text-xs transition-all ${
                    entry.name === currentUserName
                      ? 'bg-[#edf3ec] dark:bg-[#202d1f] border border-[#cdddc9] dark:border-[#384936] font-semibold'
                      : 'bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#222d21]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-5 text-center font-bold text-[11px] text-[#7d8778]">
                      #{entry.rank}
                    </span>
                    <img
                      src={entry.avatar}
                      alt={entry.name}
                      className="w-7 h-7 rounded-full object-cover ring-2 ring-[#3d523c]/20"
                    />
                    <div className="min-w-0">
                      <h4 className="text-xs font-semibold text-[#191c18] dark:text-[#f0f5ef] truncate">
                        {entry.name}
                      </h4>
                      <span className="text-[10px] text-[#7d8778] block">Level {entry.level}</span>
                    </div>
                  </div>

                  <span className="font-mono text-xs font-bold text-[#3d523c] dark:text-[#7da575]">
                    {entry.xp} XP
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Unlocked Badges Drawer */}
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-3xl p-5 space-y-3 shadow-xs transition-colors">
            <h3 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef] uppercase tracking-wider">
              Earned Badges ({playerStats.badges.length})
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {playerStats.badges.map((badge) => (
                <div
                  key={badge.id}
                  className="p-3 rounded-2xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#222d21] text-center space-y-1"
                  title={badge.description}
                >
                  <span className="text-xl block">{badge.icon}</span>
                  <span className="text-[10px] font-bold text-[#191c18] dark:text-[#f0f5ef] block truncate">
                    {badge.name}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
