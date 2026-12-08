'use client';

import { useEffect, useState } from 'react';
import { Check, Star } from 'lucide-react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { t } from '@/i18n';
import type { TranslationKeys } from '@/i18n/en';
import type { PlannerTemplate } from './types';

/** One template row: name, Basic badge, description, how many items. */
function TemplateRow({ tpl, dict, selected, onClick }: {
  tpl: PlannerTemplate; dict: TranslationKeys; selected?: boolean; onClick: () => void;
}) {
  const days = new Set(tpl.events.map((e) => e.dayOffset ?? -1));
  const multi = !days.has(-1) || days.size > 1;
  return (
    <button type="button" onClick={onClick}
      className={`flex w-full items-start gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors hover:bg-muted ${selected ? 'border-primary bg-primary/10' : 'border-border'}`}>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 font-medium">
          {tpl.name}
          {tpl.is_standard && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-muted px-1.5 text-[10px] text-muted-foreground">
              <Star className="h-3 w-3" />{t(dict, 'experience.planner.standardBadge')}
            </span>
          )}
        </span>
        <span className="block text-xs text-muted-foreground">
          {multi
            ? t(dict, 'experience.planner.tplDayByDay').replace('{n}', String(days.size))
            : t(dict, 'experience.planner.tplEveryDay').replace('{n}', String(tpl.events.length))}
          {tpl.description ? ` · ${tpl.description}` : ''}
        </span>
      </span>
      {selected && <Check className="mt-0.5 h-4 w-4 text-primary" />}
    </button>
  );
}

/** LOAD TEMPLATE: pick a saved template; it replaces this retreat's schedule. */
type LoadProps = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  dict: TranslationKeys;
  templates: PlannerTemplate[];
  onRefresh: () => void;
  onLoad: (tpl: PlannerTemplate) => Promise<boolean>;
};
export function LoadTemplateDialog(props: LoadProps) {
  // The body mounts fresh on every open, so its picks start empty
  return <Dialog open={props.open} onOpenChange={props.onOpenChange}>{props.open && <LoadBody {...props} />}</Dialog>;
}
function LoadBody({ onOpenChange, dict, templates, onRefresh, onLoad }: LoadProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { onRefresh(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const tpl = templates.find((x) => x.id === picked) ?? null;
  return (
    <>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t(dict, 'experience.planner.loadTplTitle')}</DialogTitle>
          <DialogDescription>{t(dict, 'experience.planner.loadTplDesc')}</DialogDescription>
        </DialogHeader>
        <div className="max-h-80 space-y-1.5 overflow-y-auto">
          {templates.length === 0 && <p className="text-sm text-muted-foreground">{t(dict, 'experience.planner.noTemplates')}</p>}
          {templates.map((x) => (
            <TemplateRow key={x.id} tpl={x} dict={dict} selected={x.id === picked} onClick={() => setPicked(x.id)} />
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t(dict, 'experience.planner.cancel')}</Button>
          <Button disabled={!tpl || busy} onClick={async () => {
            if (!tpl) return;
            setBusy(true);
            const ok = await onLoad(tpl);
            setBusy(false);
            if (ok) onOpenChange(false);
          }}>{t(dict, 'experience.planner.loadTpl')}</Button>
        </DialogFooter>
      </DialogContent>
    </>
  );
}

/** SAVE AS TEMPLATE (admins): save this schedule as a new template, or over an existing one. */
type SaveProps = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  dict: TranslationKeys;
  templates: PlannerTemplate[];
  onRefresh: () => void;
  onSave: (target: { name: string; description?: string } | { replaceId: string }) => Promise<boolean>;
};
export function SaveAsTemplateDialog(props: SaveProps) {
  return <Dialog open={props.open} onOpenChange={props.onOpenChange}>{props.open && <SaveBody {...props} />}</Dialog>;
}
function SaveBody({ onOpenChange, dict, templates, onRefresh, onSave }: SaveProps) {
  const [tab, setTab] = useState<'new' | 'replace'>('new');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [replaceId, setReplaceId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => { onRefresh(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const canSave = tab === 'new' ? !!name.trim() : !!replaceId;
  async function submit() {
    if (!canSave || busy) return;
    setBusy(true); setFailed(false);
    const ok = await onSave(tab === 'new'
      ? { name: name.trim(), description: description.trim() || undefined }
      : { replaceId: replaceId! });
    setBusy(false);
    if (ok) onOpenChange(false); else setFailed(true);
  }

  return (
    <>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t(dict, 'experience.planner.saveAsTplTitle')}</DialogTitle>
          <DialogDescription>{t(dict, 'experience.planner.saveAsTplDesc')}</DialogDescription>
        </DialogHeader>
        <Tabs value={tab} onValueChange={(v) => setTab(v as 'new' | 'replace')}>
          <TabsList>
            <TabsTrigger value="new">{t(dict, 'experience.planner.saveAsNew')}</TabsTrigger>
            <TabsTrigger value="replace">{t(dict, 'experience.planner.replaceExisting')}</TabsTrigger>
          </TabsList>
          <TabsContent value="new" className="space-y-3 pt-2">
            <div className="space-y-1">
              <Label htmlFor="sat-name">{t(dict, 'experience.planner.tplNameLabel')}</Label>
              <Input id="sat-name" value={name} onChange={(e) => setName(e.target.value)}
                placeholder={t(dict, 'experience.planner.tplNamePlaceholder')} autoFocus
                onKeyDown={(e) => { if (e.key === 'Enter') void submit(); }} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sat-desc">{t(dict, 'experience.planner.tplDescLabel')}</Label>
              <Input id="sat-desc" value={description} onChange={(e) => setDescription(e.target.value)}
                placeholder={t(dict, 'experience.planner.tplDescPlaceholder')} />
            </div>
          </TabsContent>
          <TabsContent value="replace" className="pt-2">
            <div className="max-h-72 space-y-1.5 overflow-y-auto">
              {templates.length === 0 && <p className="text-sm text-muted-foreground">{t(dict, 'experience.planner.noTemplates')}</p>}
              {templates.map((x) => (
                <TemplateRow key={x.id} tpl={x} dict={dict} selected={x.id === replaceId} onClick={() => setReplaceId(x.id)} />
              ))}
            </div>
          </TabsContent>
        </Tabs>
        {failed && <p className="text-sm text-destructive">{t(dict, 'experience.planner.saveFailed')}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t(dict, 'experience.planner.cancel')}</Button>
          <Button disabled={!canSave || busy} onClick={submit}>
            {tab === 'new' ? t(dict, 'experience.planner.createTpl') : t(dict, 'experience.planner.replaceTpl')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </>
  );
}
