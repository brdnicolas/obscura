import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Thumbnail } from './Thumbnail';

afterEach(() => vi.useRealTimers());

describe('Thumbnail', () => {
  it('retries a thumbnail that is not ready yet, with a growing pause', () => {
    vi.useFakeTimers();
    const { container } = render(<Thumbnail src="/t/a1?size=thumbnail" alt="" aria-label="Photo" />);
    const img = () => container.querySelector('img') as HTMLImageElement;
    expect(img().getAttribute('src')).toBe('/t/a1?size=thumbnail');
    fireEvent.error(img());
    act(() => vi.advanceTimersByTime(999));
    expect(img().getAttribute('src')).toBe('/t/a1?size=thumbnail');
    act(() => vi.advanceTimersByTime(1));
    expect(img().getAttribute('src')).toBe('/t/a1?size=thumbnail&retry=1');
    fireEvent.error(img());
    act(() => vi.advanceTimersByTime(2000));
    expect(img().getAttribute('src')).toBe('/t/a1?size=thumbnail&retry=2');
    fireEvent.load(img());
    expect(screen.getByRole('button', { name: 'Photo' })).toBeInTheDocument();
  });
});
