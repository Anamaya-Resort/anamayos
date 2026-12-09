'use client';

import { useState } from 'react';
import { Loader2, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { DeskGuest } from '../types';
import { deskApi } from './api';
import { errorText, type DeskLabels } from './labels';

/** "Walk-in" button + form: creates the person and a same-day folio. */
export function WalkInButton({ labels, onCreated }: { labels: DeskLabels; onCreated: (g: DeskGuest) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => { setName(''); setEmail(''); setPhone(''); setError(null); };

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const g = await deskApi.walkIn({ name: name.trim(), email: email.trim() || null, phone: phone.trim() || null });
      setOpen(false);
      reset();
      onCreated(g);
    } catch (e) {
      setError(errorText(labels, (e as { code?: string }).code));
    } finally {
      setBusy(false);
    }
  };

  const field = (label: string, value: string, set: (v: string) => void, type = 'text') => (
    <label className="block space-y-1.5">
      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
      <Input type={type} value={value} onChange={(e) => set(e.target.value)} className="h-11 text-base md:text-sm" />
    </label>
  );

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} className="h-11 w-full">
        <UserPlus className="size-4" />
        {labels.walkIn}
      </Button>
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{labels.walkInTitle}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {field(labels.fullName, name, setName)}
            {field(labels.email, email, setEmail, 'email')}
            {field(labels.phone, phone, setPhone, 'tel')}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>{labels.cancel}</Button>
            <Button disabled={busy || !name.trim()} onClick={save}>
              {busy && <Loader2 className="size-4 animate-spin" />}
              {labels.create}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
