'use client';

import { useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { deskApi } from './api';
import { errorText, type DeskLabels } from './labels';

/** "+ Misc item": charge something that isn't in the catalog (name, note, price). */
export function MiscItemButton({ bookingId, labels, onDone }: { bookingId: string; labels: DeskLabels; onDone: (chargeId: string) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => { setName(''); setDescription(''); setPrice(''); setError(null); };
  const amount = Number(price);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const { id } = await deskApi.create({ kind: 'misc', bookingId, name: name.trim(), description: description.trim() || null, price: amount, quantity: 1 });
      setOpen(false);
      reset();
      onDone(id);
    } catch (e) {
      setError(errorText(labels, (e as { code?: string }).code));
    } finally {
      setBusy(false);
    }
  };

  const label = (text: string) => <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{text}</span>;

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)} className="h-8">
        <Plus className="size-4" />
        {labels.miscItem}
      </Button>
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{labels.miscItem}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <label className="block space-y-1.5">
              {label(labels.itemName)}
              <Input value={name} onChange={(e) => setName(e.target.value)} className="h-11 text-base md:text-sm" />
            </label>
            <label className="block space-y-1.5">
              {label(labels.description)}
              <Input value={description} onChange={(e) => setDescription(e.target.value)} className="h-11 text-base md:text-sm" />
            </label>
            <label className="flex flex-col gap-1.5">
              {label(labels.price)}
              <Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ''))} className="h-11 w-40 text-base tabular-nums md:text-sm" />
            </label>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>{labels.cancel}</Button>
            <Button disabled={busy || !name.trim() || !(amount > 0)} onClick={save}>
              {busy && <Loader2 className="size-4 animate-spin" />}
              {labels.addToFolio}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
