import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import toast from 'react-hot-toast';
import { QuantityField } from '../QuantityField';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn() } }));

beforeEach(() => vi.clearAllMocks());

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

  it('refuses an amount that only rounding pushes past the limit', () => {
    const { input, onCommit, type } = setup();
    type('2147483645');
    fireEvent.blur(input);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('rounds a typed amount up to a multiple of the order step', () => {
    const { input, onCommit, type } = setup();
    type('41');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onCommit).toHaveBeenCalledWith(50);
  });

  it.each(['', '20'])('keeps the current amount without comment when "%s" is typed', value => {
    const { input, onCommit, type } = setup();
    type(value);
    fireEvent.blur(input);
    expect(onCommit).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
    expect(input).toHaveValue('20');
  });

  // "1.5" used to become 15, and a long number used to be cut short.
  it.each(['0', '-5', 'abc', '1.5', '1.000', '2147483648'])('refuses "%s" and says why', value => {
    const { input, onCommit, type } = setup();
    type(value);
    fireEvent.blur(input);
    expect(onCommit).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Digite um número inteiro entre 1 e 2.147.483.647');
    expect(input).toHaveValue('20');
  });
});
