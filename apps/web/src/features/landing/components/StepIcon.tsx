import {
  Calendar,
  Clock,
  FileText,
  Filter,
  Globe,
  Hash,
  Mail,
  MessageCircle,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
  Table2,
  Webhook,
} from 'lucide-react';
import type { WorkflowStep } from '../data/workflows';

export function StepIcon({
  name,
  className = 'w-4 h-4',
}: {
  name: WorkflowStep['iconName'];
  className?: string;
}) {
  switch (name) {
    case 'webhook':
      return <Webhook className={className} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'send':
      return <Send className={className} aria-hidden="true" />;
    case 'mail':
      return <Mail className={className} aria-hidden="true" />;
    case 'table':
      return <Table2 className={className} aria-hidden="true" />;
    case 'calendar':
      return <Calendar className={className} aria-hidden="true" />;
    case 'clock':
      return <Clock className={className} aria-hidden="true" />;
    case 'file-text':
      return <FileText className={className} aria-hidden="true" />;
    case 'message':
      return <MessageSquare className={className} aria-hidden="true" />;
    case 'message-circle':
      return <MessageCircle className={className} aria-hidden="true" />;
    case 'hash':
      return <Hash className={className} aria-hidden="true" />;
    case 'shield':
      return <ShieldCheck className={className} aria-hidden="true" />;
    case 'filter':
      return <Filter className={className} aria-hidden="true" />;
    case 'globe':
      return <Globe className={className} aria-hidden="true" />;
    default:
      return <Sparkles className={className} aria-hidden="true" />;
  }
}
