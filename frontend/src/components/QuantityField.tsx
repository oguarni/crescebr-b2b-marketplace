import React, { useState } from 'react';
import { TextField } from '@mui/material';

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
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft === null) return;
    const typed = Number.parseInt(draft, 10);
    setDraft(null);
    if (!(typed > 0)) return;
    const quantity = Math.ceil(typed / step) * step;
    if (quantity !== value) onCommit(quantity);
  };

  return (
    <TextField
      size='small'
      value={draft ?? value}
      onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
        // Six digits is already far beyond any order this catalog takes.
        setDraft(event.target.value.replace(/\D/g, '').slice(0, 6))
      }
      onBlur={commit}
      onKeyDown={(event: React.KeyboardEvent) => {
        if (event.key === 'Enter') commit();
      }}
      sx={{ width: 72, mx: 1 }}
      inputProps={{ inputMode: 'numeric', 'aria-label': label, style: { textAlign: 'center' } }}
    />
  );
};
