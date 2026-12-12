import { useState } from 'react';
import { Button, Input } from '@heroui/react';
import { Check, Copy, Link2, Mail, MessageCircle, Send } from 'lucide-react';
import { api } from '../lib/api';

interface InviteSharePanelProps {
  groupId: string;
  groupName: string;
  celebrationName: string;
  priceMinPhp: number;
  priceMaxPhp: number;
  welcomeMessage: string;
  groupCode: string;
  inviteUrl: string;
}

export function InviteSharePanel({
  groupId,
  groupName,
  celebrationName,
  priceMinPhp,
  priceMaxPhp,
  welcomeMessage,
  groupCode,
  inviteUrl,
}: InviteSharePanelProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedMessenger, setCopiedMessenger] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [sendingEmails, setSendingEmails] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  const shareText = [
    `You're invited to "${groupName}" (${celebrationName}) on WISH APP!`,
    `Gift Budget: ₱${priceMinPhp.toLocaleString()} - ₱${priceMaxPhp.toLocaleString()} PHP`,
    welcomeMessage ? `Message: ${welcomeMessage}` : '',
    `Join here: ${inviteUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  const copyText = async (text: string, onDone: (v: boolean) => void) => {
    try {
      await navigator.clipboard.writeText(text);
      onDone(true);
      setTimeout(() => onDone(false), 2000);
    } catch {
      // Fallback if clipboard API unavailable
    }
  };

  const handleMessengerShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Join ${groupName} on WISH APP`,
          text: shareText,
          url: inviteUrl,
        });
        return;
      } catch {
        // User cancelled or unsupported; fallback below
      }
    }
    await copyText(shareText, setCopiedMessenger);
    window.open(
      `https://www.facebook.com/dialog/send?link=${encodeURIComponent(inviteUrl)}&redirect_uri=${encodeURIComponent(inviteUrl)}`,
      '_blank',
      'noopener,noreferrer',
    );
  };

  const handleSendEmails = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    setEmailFeedback(null);

    const emails = emailInput
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (emails.length === 0) {
      setEmailError('Please enter at least one email address.');
      return;
    }

    setSendingEmails(true);
    try {
      const res = await api.sendEmailInvites(groupId, emails);
      if (res.sent.length > 0) {
        setEmailFeedback(`Invitation sent to ${res.sent.length} recipient(s): ${res.sent.join(', ')}`);
        setEmailInput('');
      }
      if (res.failed.length > 0) {
        setEmailError(`Failed to send to: ${res.failed.map((f) => f.email).join(', ')}`);
      }
    } catch (err) {
      setEmailError(err instanceof Error ? err.message : 'Failed to send email invites.');
    } finally {
      setSendingEmails(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Group Code */}
      <div className="rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-rose-50 p-4">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-rose-600">
              Group Code
            </p>
            <p className="mt-1 break-all font-mono text-xl font-bold tracking-widest text-slate-900 sm:text-2xl">
              {groupCode}
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            onPress={() => copyText(groupCode, setCopiedCode)}
            className="w-full rounded-xl bg-white font-semibold text-rose-600 shadow-xs ring-1 ring-rose-200 sm:w-auto"
          >
            {copiedCode ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            {copiedCode ? 'Copied!' : 'Copy Code'}
          </Button>
        </div>
      </div>

      {/* Invitation Link */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <Link2 className="h-4 w-4 text-violet-600" />
          Invitation Link (Skips Group Code)
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Anyone who opens this link only needs to log in or create an account — no group code required.
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Input
            type="text"
            readOnly
            fullWidth
            value={inviteUrl}
            className="rounded-xl bg-slate-50 text-sm"
          />
          <Button
            type="button"
            variant="primary"
            onPress={() => copyText(shareText, setCopiedLink)}
            className="w-full shrink-0 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 font-semibold text-white sm:w-auto"
          >
            {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copiedLink ? 'Copied!' : 'Copy Invite & Message'}
          </Button>
        </div>
      </div>

      {/* Messenger */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <MessageCircle className="h-4 w-4 text-blue-600" />
              Share via Messenger
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Shares your group message and direct invitation link via Messenger.
            </p>
          </div>
          <Button
            type="button"
            variant="primary"
            onPress={handleMessengerShare}
            className="w-full shrink-0 rounded-xl bg-blue-600 font-semibold text-white hover:bg-blue-700 sm:w-auto"
          >
            <MessageCircle className="h-4 w-4" />
            {copiedMessenger ? 'Opening Messenger...' : 'Share on Messenger'}
          </Button>
        </div>
      </div>

      {/* Email Invites */}
      <form onSubmit={handleSendEmails} className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <Mail className="h-4 w-4 text-rose-500" />
          Send Email Invitations
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Enter one or more participant emails (separated by commas) to send your message and direct invite link.
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Input
            type="text"
            fullWidth
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            placeholder="alex@example.com, jamie@example.com"
            className="rounded-xl"
          />
          <Button
            type="submit"
            variant="primary"
            isDisabled={sendingEmails}
            className="w-full shrink-0 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 font-semibold text-white sm:w-auto"
          >
            <Send className="h-4 w-4" />
            {sendingEmails ? 'Sending...' : 'Send Emails'}
          </Button>
        </div>
        {emailFeedback && <p className="mt-2 text-xs font-semibold text-emerald-700">{emailFeedback}</p>}
        {emailError && <p className="mt-2 text-xs font-semibold text-rose-600">{emailError}</p>}
      </form>
    </div>
  );
}
