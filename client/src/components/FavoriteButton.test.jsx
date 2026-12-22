import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import FavoriteButton from './FavoriteButton';
import { api } from '../api';

vi.mock('../api', () => ({ api: vi.fn() }));
const room = { id: 7, name: 'A-101', isFavorite: false };
const star = () => screen.getByRole('button', { name: 'Favorite A-101' });

describe('FavoriteButton', () => {
  beforeEach(() => vi.resetAllMocks());
  it('saves and then removes a room', async () => {
    api.mockResolvedValue(null);
    render(<FavoriteButton room={room} />);
    fireEvent.click(star());
    await waitFor(() => expect(star()).toHaveAttribute('aria-pressed', 'true'));
    expect(api).toHaveBeenLastCalledWith('/favorites/7', { method: 'PUT' });
    fireEvent.click(star());
    await waitFor(() => expect(star()).toHaveAttribute('aria-pressed', 'false'));
    expect(api).toHaveBeenLastCalledWith('/favorites/7', { method: 'DELETE' });
  });
  it('keeps the star unchanged and shows the error when saving fails', async () => {
    api.mockRejectedValue(Error('Network unavailable'));
    render(<FavoriteButton room={room} />);
    fireEvent.click(star());
    expect(await screen.findByRole('alert')).toHaveTextContent('Network unavailable');
    expect(star()).toHaveAttribute('aria-pressed', 'false');
  });
});
