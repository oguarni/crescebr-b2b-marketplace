import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QuantityField } from '../QuantityField';

const setup = () => {
  const onCommit = vi.fn();
  render(<QuantityField value={20} step={10} label='Quantidade' onCommit={onCommit} />);
  const input = screen.getByLabelText('Quantidade');
  const type = (value: string) => fireEvent.change(input, { target: { value } });
  return { input, onCommit, type };
};

describe('QuantityField', () => {
  it('reports the amount on blur, not while it is being typed', () => {
    const { input, onCommit, type } = setup();
    type('');
    type('4');
    type('40');
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.blur(input);
    expect(onCommit).toHaveBeenCalledExactlyOnceWith(40);
  });

  it('rounds a typed amount up to a multiple of the order step', () => {
    const { input, onCommit, type } = setup();
    type('41');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onCommit).toHaveBeenCalledWith(50);
  });

  it.each(['', '0', 'abc', '20'])('keeps the current amount when "%s" is typed', value => {
    const { input, onCommit, type } = setup();
    type(value);
    fireEvent.blur(input);
    expect(onCommit).not.toHaveBeenCalled();
    expect(input).toHaveValue('20');
  });
});
