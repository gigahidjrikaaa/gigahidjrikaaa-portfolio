"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { adminApi, SeoSettingsResponse } from "@/services/api";
import { useToast } from "@/components/ui/toast";
import { saveErrorDescription } from "@/lib/saveError";
import AdminField from "@/components/admin/form/AdminField";
import FormSection from "@/components/admin/form/FormSection";
import {
  inputClass,
  textareaClass,
  selectClass,
  invalidClass,
} from "@/components/admin/form/styles";
import { cn } from "@/lib/utils";
import { Plus, Tag, Trash2 } from "lucide-react";
import LoadingAnimation from "@/components/ui/LoadingAnimation";

const CHANGE_FREQS = ['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'] as const;
type ChangeFreq = typeof CHANGE_FREQS[number];

const SEO_DEFAULTS: Partial<SeoSettingsResponse> = {
  site_title: '',
  site_description: '',
  keywords: '',
  og_image_url: '',
  canonical_url: '',
  sitemap_home_priority: 1.0,
  sitemap_home_changefreq: 'daily',
  sitemap_blog_enabled: true,
  sitemap_blog_priority: 0.9,
  sitemap_blog_changefreq: 'daily',
  sitemap_posts_enabled: true,
  sitemap_posts_priority: 0.8,
  sitemap_posts_changefreq: 'monthly',
  sitemap_custom_pages: '[]',
};

const isValidHttpUrl = (value: string) => /^https?:\/\/\S+$/i.test(value.trim());

const clampText = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max).trimEnd()}...` : text;

const CharCount = ({ value, max }: { value: string; max: number }) => (
  <span
    className={cn(
      "text-xs tabular-nums",
      value.length > max ? "font-medium text-rose-600" : "text-slate-400"
    )}
  >
    {value.length}/{max}
  </span>
);

interface SitemapRowProps {
  label: string;
  path: string;
  enabled: boolean;
  disableToggle?: boolean;
  priority: number;
  changefreq: string;
  onToggle?: () => void;
  onPriorityChange: (v: number) => void;
  onFreqChange: (v: string) => void;
}

function SitemapRow({ label, path, enabled, disableToggle, priority, changefreq, onToggle, onPriorityChange, onFreqChange }: SitemapRowProps) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-3 items-center rounded-2xl border border-slate-200 bg-white p-3 transition-opacity sm:grid-cols-[1fr_auto_100px_130px]",
        enabled || disableToggle ? "" : "opacity-60"
      )}
    >
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-800">{label}</p>
        <p className="truncate font-mono text-xs text-slate-400">{path}</p>
      </div>
      <div className="flex items-center">
        {disableToggle ? (
          <span className="text-xs text-slate-400">Always on</span>
        ) : (
          <button
            type="button"
            onClick={onToggle}
            role="switch"
            aria-checked={enabled}
            aria-label={`${label} included in sitemap`}
            className={cn(
              "relative inline-flex h-6 w-11 cursor-pointer rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20",
              enabled ? "bg-emerald-600" : "bg-slate-300"
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform",
                enabled ? "translate-x-5.5" : "translate-x-0.5"
              )}
            />
          </button>
        )}
      </div>
      <div>
        <input
          type="number"
          min={0}
          max={1}
          step={0.1}
          value={priority}
          onChange={(e) => onPriorityChange(parseFloat(e.target.value) || 0)}
          disabled={!enabled && !disableToggle}
          aria-label={`Priority for ${label}`}
          className={cn(inputClass, "h-9")}
        />
      </div>
      <div>
        <select
          value={changefreq}
          onChange={(e) => onFreqChange(e.target.value)}
          disabled={!enabled && !disableToggle}
          aria-label={`Change frequency for ${label}`}
          className={cn(selectClass, "h-9")}
        >
          {CHANGE_FREQS.map(f => <option key={f} value={f}>{f}</option>)}
        </select>
      </div>
    </div>
  );
}

const SeoPage = () => {
  const [seo, setSeo] = useState<Partial<SeoSettingsResponse>>(SEO_DEFAULTS);
  const [savedData, setSavedData] = useState<Partial<SeoSettingsResponse> | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [urlErrors, setUrlErrors] = useState<{
    og_image_url?: string;
    canonical_url?: string;
  }>({});
  const { toast } = useToast();

  useEffect(() => {
    const fetchSeoSettings = async () => {
      try {
        const data = await adminApi.getSeoSettings();
        setSeo(data);
        setSavedData(data);
      } catch (error) {
        console.error('Failed to fetch SEO settings', error);
        toast({
          title: 'Unable to load SEO settings',
          description: 'Please reload the page to try again.',
          variant: 'error',
        });
      } finally {
        setLoading(false);
      }
    };

    fetchSeoSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isDirty = useMemo(
    () => (savedData ? JSON.stringify(seo) !== JSON.stringify(savedData) : false),
    [seo, savedData]
  );

  const handleChange = (field: keyof SeoSettingsResponse, value: string) => {
    setSeo(prev => ({ ...prev, [field]: value }));
    if (field === 'og_image_url' || field === 'canonical_url') {
      setUrlErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  const handleBoolToggle = (field: keyof SeoSettingsResponse) => {
    setSeo(prev => ({ ...prev, [field]: !prev[field as keyof typeof prev] }));
  };

  const handleNumChange = (field: keyof SeoSettingsResponse, value: number) => {
    setSeo(prev => ({ ...prev, [field]: value }));
  };

  // Custom pages helpers
  type CustomPage = { url: string; priority: number; changefreq: ChangeFreq };
  const parsedCustomPages = (): CustomPage[] => {
    try { return JSON.parse(seo.sitemap_custom_pages || '[]'); }
    catch { return []; }
  };
  const updateCustomPages = (pages: CustomPage[]) => {
    setSeo(prev => ({ ...prev, sitemap_custom_pages: JSON.stringify(pages) }));
  };

  const handleSave = async () => {
    // Client-side URL checks mirror the server's HttpUrl validation.
    const problems: Array<{ id: string; label: string; message: string }> = [];
    const og = (seo.og_image_url || '').trim();
    const canonical = (seo.canonical_url || '').trim();
    if (og && !isValidHttpUrl(og)) {
      problems.push({
        id: 'og_image_url',
        label: 'Open graph image',
        message: 'Enter a full URL starting with http:// or https://.',
      });
    }
    if (canonical && !isValidHttpUrl(canonical)) {
      problems.push({
        id: 'canonical_url',
        label: 'Canonical URL',
        message: 'Enter a full URL starting with http:// or https://.',
      });
    }

    if (problems.length) {
      setUrlErrors({
        og_image_url: problems.find(p => p.id === 'og_image_url')?.message,
        canonical_url: problems.find(p => p.id === 'canonical_url')?.message,
      });
      toast({
        title: `${problems.length} ${problems.length === 1 ? 'field needs' : 'fields need'} attention`,
        description: problems.map(p => p.label).join(', '),
        variant: 'error',
      });
      const first = document.getElementById(problems[0].id);
      first?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      (first as HTMLElement | null)?.focus();
      return;
    }

    setUrlErrors({});
    setSaving(true);
    try {
      await adminApi.updateSeoSettings(seo);
      setSavedData(seo);
      toast({
        title: 'SEO settings saved',
        description: 'Changes appear on the site after the next build or revalidation.',
        variant: 'success',
      });
    } catch (error) {
      console.error('Failed to save SEO settings', error);
      toast({
        title: 'Unable to save SEO settings',
        description: saveErrorDescription(error, 'Please try again in a moment.'),
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    setSeo(savedData ?? SEO_DEFAULTS);
    setUrlErrors({});
  };

  const siteTitle = (seo.site_title || '').trim();
  const siteDescription = (seo.site_description || '').trim();
  const displayUrl = (() => {
    const canonical = (seo.canonical_url || '').trim();
    if (!canonical) return 'yourdomain.com';
    return canonical.replace(/^https?:\/\//i, '').replace(/\/$/, '');
  })();

  if (loading) {
    return (
      <div className="py-16">
        <LoadingAnimation label="Loading SEO settings..." size="sm" />
      </div>
    );
  }

  return (
    <section className="space-y-8 pb-28">
      <FormSection
        id="seo-defaults"
        title="Site defaults"
        description="Text used across the whole site: search results, browser tabs and social shares."
      >
        <div className="space-y-5">
          {/* Live search result preview from the current values */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">Search result preview</p>
            <p className="mt-2 truncate text-lg font-medium text-slate-900">
              {clampText(siteTitle, 60) || 'Your site title'}
            </p>
            <p className="mt-0.5 truncate text-xs text-emerald-700">{displayUrl}</p>
            <p className="mt-1 line-clamp-2 text-sm text-slate-600">
              {clampText(siteDescription, 160) || 'Add a site description and it will appear here.'}
            </p>
          </div>

          <AdminField
            id="site_title"
            label="Site title"
            hint="Appears in browser tabs and as the linked title in search results. Around 50 to 60 characters fits Google."
            trailing={<CharCount value={siteTitle} max={60} />}
          >
            {({ id, describedBy, invalid }) => (
              <input
                id={id}
                type="text"
                value={seo.site_title || ''}
                onChange={(e) => handleChange('site_title', e.target.value)}
                placeholder="Giga Hidjrika - Blockchain Developer & Software Engineer"
                aria-describedby={describedBy}
                aria-invalid={invalid}
                className={inputClass}
              />
            )}
          </AdminField>

          <AdminField
            id="site_description"
            label="Site description"
            hint="Shown under the title in search results and when the site is shared. Around 150 to 160 characters fits Google."
            trailing={<CharCount value={siteDescription} max={160} />}
          >
            {({ id, describedBy, invalid }) => (
              <textarea
                id={id}
                rows={3}
                value={seo.site_description || ''}
                onChange={(e) => handleChange('site_description', e.target.value)}
                placeholder="Personal portfolio showcasing projects in AI, Blockchain, and Web Development."
                aria-describedby={describedBy}
                aria-invalid={invalid}
                className={textareaClass}
              />
            )}
          </AdminField>

          <AdminField
            id="keywords"
            label="Keywords"
            hint="Comma separated keywords for search engines. Most search engines ignore these today; they are harmless to keep."
          >
            {({ id, describedBy, invalid }) => (
              <div>
                <textarea
                  id={id}
                  rows={3}
                  value={seo.keywords || ''}
                  onChange={(e) => handleChange('keywords', e.target.value)}
                  placeholder="blockchain, web3, ai, python, react, next.js"
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  className={textareaClass}
                />
                {seo.keywords ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {seo.keywords.split(',').map((keyword, index) => {
                      const trimmed = keyword.trim();
                      if (!trimmed) return null;
                      return (
                        <span
                          key={index}
                          className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700"
                        >
                          <Tag className="h-3 w-3" aria-hidden />
                          {trimmed}
                        </span>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            )}
          </AdminField>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <AdminField
              id="og_image_url"
              label="Open graph image"
              error={urlErrors.og_image_url}
              hint="Image shown when your site is shared on social media (recommended: 1200x630px)."
            >
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  type="text"
                  value={seo.og_image_url || ''}
                  onChange={(e) => handleChange('og_image_url', e.target.value)}
                  placeholder="https://yourdomain.com/og-image.jpg"
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  className={cn(inputClass, invalid && invalidClass)}
                />
              )}
            </AdminField>

            <AdminField
              id="canonical_url"
              label="Canonical URL"
              error={urlErrors.canonical_url}
              hint="The preferred address of your site, used by search engines to avoid duplicates."
            >
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  type="text"
                  value={seo.canonical_url || ''}
                  onChange={(e) => handleChange('canonical_url', e.target.value)}
                  placeholder="https://gigahidjrika.com"
                  aria-describedby={describedBy}
                  aria-invalid={invalid}
                  className={cn(inputClass, invalid && invalidClass)}
                />
              )}
            </AdminField>
          </div>

          {/* Social share preview from the current values */}
          {seo.og_image_url || siteTitle || siteDescription ? (
            <div className="overflow-hidden rounded-2xl border border-slate-200">
              {seo.og_image_url ? (
                <Image
                  src={seo.og_image_url}
                  alt="Open graph preview"
                  width={1200}
                  height={630}
                  className="h-auto w-full object-cover"
                  style={{ maxHeight: '300px' }}
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.style.display = 'none';
                  }}
                />
              ) : null}
              <div className="border-t border-slate-200 bg-white p-4">
                <h3 className="text-base font-semibold text-slate-900">
                  {clampText(siteTitle, 60) || 'Your site title'}
                </h3>
                <p className="mt-1 line-clamp-2 text-sm text-slate-600">
                  {clampText(siteDescription, 160) || 'Your site description will appear here.'}
                </p>
                <p className="mt-1 text-xs text-slate-500">{displayUrl}</p>
              </div>
            </div>
          ) : null}
        </div>
      </FormSection>

      <FormSection
        id="seo-sitemap"
        title="Sitemap"
        description="Which pages appear in /sitemap.xml and with what crawl priority. Changes take effect on the next site build or revalidation (1 hour cache)."
      >
        <div className="space-y-4">
          <div className="hidden grid-cols-[1fr_auto_100px_130px] gap-3 px-3 sm:grid">
            <span className="text-xs font-semibold text-slate-400">Page</span>
            <span className="text-xs font-semibold text-slate-400">Included</span>
            <span className="text-xs font-semibold text-slate-400">Priority</span>
            <span className="text-xs font-semibold text-slate-400">Change frequency</span>
          </div>

          <div className="space-y-2">
            <SitemapRow
              label="Homepage"
              path="/"
              enabled
              disableToggle
              priority={seo.sitemap_home_priority ?? 1.0}
              changefreq={seo.sitemap_home_changefreq ?? 'daily'}
              onPriorityChange={(v) => handleNumChange('sitemap_home_priority', v)}
              onFreqChange={(v) => handleChange('sitemap_home_changefreq', v)}
            />
            <SitemapRow
              label="Blog index"
              path="/blog"
              enabled={seo.sitemap_blog_enabled ?? true}
              priority={seo.sitemap_blog_priority ?? 0.9}
              changefreq={seo.sitemap_blog_changefreq ?? 'daily'}
              onToggle={() => handleBoolToggle('sitemap_blog_enabled')}
              onPriorityChange={(v) => handleNumChange('sitemap_blog_priority', v)}
              onFreqChange={(v) => handleChange('sitemap_blog_changefreq', v)}
            />
            <SitemapRow
              label="Blog posts"
              path="/blog/:slug (all published)"
              enabled={seo.sitemap_posts_enabled ?? true}
              priority={seo.sitemap_posts_priority ?? 0.8}
              changefreq={seo.sitemap_posts_changefreq ?? 'monthly'}
              onToggle={() => handleBoolToggle('sitemap_posts_enabled')}
              onPriorityChange={(v) => handleNumChange('sitemap_posts_priority', v)}
              onFreqChange={(v) => handleChange('sitemap_posts_changefreq', v)}
            />
          </div>

          <div className="pt-2">
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-slate-700">Custom pages</p>
              <Button
                size="sm"
                variant="outline"
                className="rounded-lg bg-white"
                onClick={() => updateCustomPages([...parsedCustomPages(), { url: '', priority: 0.7, changefreq: 'monthly' as ChangeFreq }])}
              >
                <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                Add page
              </Button>
            </div>
            {parsedCustomPages().length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-sm text-slate-400">
                No custom pages. Click &ldquo;Add page&rdquo; to include extra URLs in your sitemap.
              </p>
            ) : (
              <div className="space-y-2">
                {parsedCustomPages().map((page, i) => {
                  const pages = parsedCustomPages();
                  return (
                    <div key={i} className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3">
                      <input
                        type="text"
                        value={page.url}
                        placeholder="/about or https://..."
                        aria-label={`Custom page ${i + 1} URL`}
                        onChange={(e) => {
                          pages[i] = { ...pages[i], url: e.target.value };
                          updateCustomPages(pages);
                        }}
                        className={cn(inputClass, "h-9 min-w-0 flex-1")}
                      />
                      <input
                        type="number"
                        min={0}
                        max={1}
                        step={0.1}
                        value={page.priority}
                        aria-label={`Custom page ${i + 1} priority`}
                        onChange={(e) => {
                          pages[i] = { ...pages[i], priority: parseFloat(e.target.value) || 0 };
                          updateCustomPages(pages);
                        }}
                        className={cn(inputClass, "h-9 w-20")}
                      />
                      <select
                        value={page.changefreq}
                        aria-label={`Custom page ${i + 1} change frequency`}
                        onChange={(e) => {
                          pages[i] = { ...pages[i], changefreq: e.target.value as ChangeFreq };
                          updateCustomPages(pages);
                        }}
                        className={cn(selectClass, "h-9 w-32")}
                      >
                        {CHANGE_FREQS.map(f => <option key={f} value={f}>{f}</option>)}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          const next = parsedCustomPages().filter((_, idx) => idx !== i);
                          updateCustomPages(next);
                        }}
                        className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Remove custom page ${i + 1}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </FormSection>

      {/* Sticky save bar, only while there are unsaved changes */}
      {isDirty ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-4xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between md:px-6">
            <p className="text-sm font-medium text-slate-700">You have unsaved changes</p>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={handleDiscard}
                className="text-sm font-medium text-slate-500 transition hover:text-slate-900"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
};

export default SeoPage;
