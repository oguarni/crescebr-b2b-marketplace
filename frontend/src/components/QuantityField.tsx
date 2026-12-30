import React, { useState } from 'react';
import { TextField } from '@mui/material';
import toast from 'react-hot-toast';
import { useT } from '../contexts/LanguageContext';
import { MAX_QUANTITY } from '../utils/orderQuantity';

interface QuantityFieldProps {
  value: number;
  /** The product's order step (its MOQ); a typed amount rounds up to a multiple of it. */
  step: number;
  label: string;
  onCommit: (quantity: number) => void;
}

/**
 * Quantity input that keeps what is being typed to itself and reports it on
 * blur or Enter. Reporting every keystroke made an emptied field read as zero,
 * which removed the item while its new quantity was still being typed.
 *
 * @example
 * <QuantityField value={20} step={10} label='Quantity of Bolt' onCommit={setQuantity} />
 */
export const QuantityField: React.FC<QuantityFieldProps> = ({ value, step, label, onCommit }) => {
  const t = useT();
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft === null) return;
    const text = draft.trim();
    setDraft(null);
    if (text === '') return;
    // Read whole or not at all: dropping the separator turned "1.5" into 15.
    const typed = /^\d+$/.test(text) ? Number(text) : 0;
    if (typed < 1 || typed > MAX_QUANTITY) {
      toast.error(t('common.invalidQuantity'));
      return;
    }
    const quantity = Math.ceil(typed / step) * step;
    if (quantity !== value) onCommit(quantity);
  };

  return (
    <TextField
      size='small'
      value={draft ?? value}
      onChange={(event: React.ChangeEvent<HTMLInputElement>) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event: React.KeyboardEvent) => {
        if (event.key === 'Enter') commit();
      }}
      sx={{ width: 72, mx: 1 }}
      inputProps={{ inputMode: 'numeric', 'aria-label': label, style: { textAlign: 'center' } }}
    />
  );
};
