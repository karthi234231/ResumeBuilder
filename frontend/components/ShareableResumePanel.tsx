"use client";
import { useState, useEffect } from "react";
import {
  Link2,
  Copy,
  Check,
  Trash2,
  Eye,
  Clock,
  Globe,
  EyeOff,
  Plus,
  ExternalLink,
} from "lucide-react";
import {
  createShareLink,
  getAllShares,
  deleteShare,
  getShareAnalytics,
  getShareUrl,
  type ShareRecord,
} from "@/lib/shareLink";
import { useResumeStore } from "@/store/resumeStore";

interface Props {
  resumeData: object;
  senderName?: string;
}

export default function ShareableResumePanel({ resumeData, senderName }: Props) {
  const [shares, setShares] = useState<ShareRecord[]>([]);
  const [creating, setCreating] = useState(false);
  const defaultLabel = senderName ? `${senderName}'s Resume` : "My Resume";
  const [newLabel, setNewLabel] = useState(defaultLabel);
  // MISSING-07: Sync anonymous state with the store instead of local state
  const isAnonymous = useResumeStore((s) => s.resume.isAnonymous ?? false);
  const setAnonymous = useResumeStore((s) => s.setAnonymous);
  const [expiry, setExpiry] = useState<"never" | "7" | "30" | "90">("never");
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    setShares(getAllShares());
  }, []);

  // Sync label when senderName updates (only when showCreate is closed and
  // the user hasn't typed a custom label yet)
  useEffect(() => {
    if (!showCreate) {
      setNewLabel(senderName ? `${senderName}'s Resume` : "My Resume");
    }
  }, [senderName, showCreate]);

  const handleCreate = () => {
    setCreating(true);
    const expiresInDays = expiry === "never" ? null : parseInt(expiry);
    const record = createShareLink(resumeData, {
      label: newLabel,
      expiresInDays,
      isAnonymous,
    });
    setShares(getAllShares());
    setCreating(false);
    setShowCreate(false);
    const url = getShareUrl(record.slug);
    navigator.clipboard.writeText(url).catch(() => {});
    setCopiedSlug(record.slug);
    setTimeout(() => setCopiedSlug(null), 3000);
  };

  const handleCopy = (slug: string) => {
    navigator.clipboard.writeText(getShareUrl(slug)).catch(() => {});
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 3000);
  };

  const handleDelete = (slug: string) => {
    deleteShare(slug);
    setShares(getAllShares());
  };

  return (
    <div className="space-y-4">
      {/* BUG-03: Cross-device warning banner */}
      <div className="flex items-start gap-2 px-3 py-2 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-lg text-xs text-amber-700 dark:text-amber-300">
        <span className="shrink-0">⚠</span>
        <span>Preview links only work on <strong>this device</strong> — resume data is stored locally. Share your PDF for cross-device sharing.</span>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center">
            <Link2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-800 dark:text-white">Device Preview Links</p>
            <p className="text-xs text-slate-500">
              {shares.length} active link{shares.length !== 1 ? "s" : ""}
            </p>
          </div>
        </div>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
        >
          <Plus className="w-3.5 h-3.5" /> Create preview link (same device only)
        </button>
      </div>

      {/* Create form */}
      {showCreate && (
        <div className="bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
            New Share Link
          </p>

          <div>
            <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">
              Label
            </label>
            <input
              className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="My Resume — Google Application"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">
                Expires in
              </label>
              <select
                value={expiry}
                onChange={(e) => setExpiry(e.target.value as typeof expiry)}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white"
              >
                <option value="never">Never</option>
                <option value="7">7 days</option>
                <option value="30">30 days</option>
                <option value="90">90 days</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-500 dark:text-slate-400 block mb-1">
                Privacy
              </label>
              <button
                onClick={() => setAnonymous(!isAnonymous)}
                className={`w-full flex items-center gap-2 px-3 py-2 text-sm border rounded-lg transition-all ${
                  isAnonymous
                    ? "border-amber-400 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400"
                    : "border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-400"
                }`}
              >
                {isAnonymous ? (
                  <EyeOff className="w-3.5 h-3.5" />
                ) : (
                  <Eye className="w-3.5 h-3.5" />
                )}
                {isAnonymous ? "Anonymous" : "Full info"}
              </button>
            </div>
          </div>

          {isAnonymous && (
            <p className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 rounded-lg px-3 py-2">
              Name and contact info will be hidden from the shared link
            </p>
          )}

          <div className="flex gap-2 pt-1">
            <button
              onClick={() => setShowCreate(false)}
              className="flex-1 py-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleCreate}
              disabled={creating || !newLabel.trim()}
              className="flex-1 py-2 text-sm bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg font-medium transition-colors"
            >
              {creating ? "Creating..." : "Generate & Copy Link"}
            </button>
          </div>
        </div>
      )}

      {/* Empty state */}
      {shares.length === 0 && !showCreate && (
        <div className="text-center py-8 text-slate-400">
          <Globe className="w-8 h-8 mx-auto mb-2 opacity-40" />
          <p className="text-sm">No shared links yet</p>
          <p className="text-xs mt-1">Create a link to share your resume with a URL</p>
        </div>
      )}

      {/* Share list */}
      <div className="space-y-3">
        {shares.map((share) => {
          const analytics = getShareAnalytics(share);
          const url = getShareUrl(share.slug);
          const isCopied = copiedSlug === share.slug;

          return (
            <div
              key={share.slug}
              className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <p className="text-sm font-semibold text-slate-800 dark:text-white truncate">
                      {share.label}
                    </p>
                    {share.isAnonymous && (
                      <span className="flex-shrink-0 text-xs bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 px-1.5 py-0.5 rounded-md">
                        anon
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-indigo-600 dark:text-indigo-400 truncate font-mono">
                    /r/{share.slug}
                  </p>
                </div>
                <div className="flex items-center gap-1 ml-2">
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                    title="Open"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                  </a>
                  <button
                    onClick={() => handleCopy(share.slug)}
                    className={`p-1.5 rounded-lg transition-all ${
                      isCopied
                        ? "bg-green-100 dark:bg-green-900/30"
                        : "hover:bg-slate-100 dark:hover:bg-slate-700"
                    }`}
                    title="Copy link"
                  >
                    {isCopied ? (
                      <Check className="w-3.5 h-3.5 text-green-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-slate-400" />
                    )}
                  </button>
                  <button
                    onClick={() => handleDelete(share.slug)}
                    className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                    title="Delete"
                    aria-label={`Delete share link: ${share.label}`}
                  >
                    <Trash2 className="w-3.5 h-3.5 text-slate-400 hover:text-red-500" />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs text-slate-500">
                <span className="flex items-center gap-1">
                  <Eye className="w-3 h-3" /> {analytics.totalViews} view
                  {analytics.totalViews !== 1 ? "s" : ""}
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {analytics.daysActive}d active
                </span>
                {analytics.lastViewed && <span>Last: {analytics.lastViewed}</span>}
                {share.expiresAt && (
                  <span className="text-amber-600 dark:text-amber-400">
                    Exp: {new Date(share.expiresAt).toLocaleDateString()}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Info */}
      <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900 rounded-lg px-3 py-2.5">
        <p className="text-xs text-blue-600 dark:text-blue-400">
          <span className="font-semibold">Note:</span> Links are stored locally in your
          browser. The recipient must open the link on the same device, or use the export
          feature for cross-device sharing.
        </p>
      </div>
    </div>
  );
}
