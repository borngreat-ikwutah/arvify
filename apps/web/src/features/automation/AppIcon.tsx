import React from 'react';
import {
  Webhook,
  Clock,
  Globe,
  Send,
  Mail,
  MessageSquare,
  MessageCircle,
  Bot,
  Table,
  Zap,
  Sparkles,
  Database,
  Code2,
  GitFork,
  Play,
  CheckCircle2,
  Plug
} from 'lucide-react';

const ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  Webhook,
  Clock,
  Globe,
  Send,
  Mail,
  MessageSquare,
  MessageCircle,
  Bot,
  Table,
  Zap,
  Sparkles,
  Database,
  Code2,
  GitFork,
  Play,
  CheckCircle2,
  Plug
};

interface AppIconProps {
  name?: string;
  className?: string;
}

export const AppIcon: React.FC<AppIconProps> = ({ name, className = 'w-4 h-4' }) => {
  const Component = (name && ICON_MAP[name]) || Plug;
  return <Component className={className} />;
};

export function getAppAccentClasses(accent?: string): {
  stripe: string;
  iconBox: string;
} {
  switch (accent) {
    case 'maroon':
      return {
        stripe: 'bg-[#852137] dark:bg-[#e6879e]',
        iconBox:
          'bg-[#fbf3f5] dark:bg-[#351821] border-[#e2b0bc] dark:border-[#542131] text-[#852137] dark:text-[#f092a8]'
      };
    case 'teal':
      return {
        stripe: 'bg-[#1f7a67] dark:bg-[#4db69f]',
        iconBox:
          'bg-[#eef8f5] dark:bg-[#142b25] border-[#bfe2d8] dark:border-[#245246] text-[#1f7a67] dark:text-[#5cc9b0]'
      };
    case 'amber':
      return {
        stripe: 'bg-[#b4691e] dark:bg-[#d99b38]',
        iconBox:
          'bg-[#fdf6ec] dark:bg-[#2b2012] border-[#edd5b4] dark:border-[#523b1c] text-[#b4691e] dark:text-[#e5a94c]'
      };
    case 'slate':
      return {
        stripe: 'bg-[#677264] dark:bg-[#8fa08d]',
        iconBox:
          'bg-[#f4f0e8] dark:bg-[#202920] border-[#dcd4c6] dark:border-[#324031] text-[#50584b] dark:text-[#a3b2a0]'
      };
    case 'forest':
    default:
      return {
        stripe: 'bg-[#3d523c] dark:bg-[#7da575]',
        iconBox:
          'bg-[#edf3ec] dark:bg-[#1d2b1c] border-[#cdddc9] dark:border-[#344932] text-[#3d523c] dark:text-[#7da575]'
      };
  }
}
