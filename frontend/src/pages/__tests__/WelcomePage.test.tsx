import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { WelcomePage } from '../WelcomePage';

const mockValidateGroupCode = vi.fn();

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    groups: [],
    loading: false,
    loginWithUsername: vi.fn(),
    registerWithUsername: vi.fn(),
    refreshProfile: vi.fn(),
    logout: vi.fn(),
  }),
}));

vi.mock('../../lib/api', () => ({
  api: {
    validateGroupCode: (...args: unknown[]) => mockValidateGroupCode(...args),
    joinGroup: vi.fn(),
  },
}));

describe('WelcomePage', () => {
  it('renders a single Login card with Verify Group Code and Create a Group links', () => {
    render(
      <MemoryRouter>
        <WelcomePage />
      </MemoryRouter>,
    );

    expect(screen.getByText('Login')).toBeInTheDocument();
    expect(screen.getByLabelText(/Username/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Verify Group Code/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Create a Group/i })).toBeInTheDocument();
  });

  it('shows "Not Existing code" when an invalid group code is submitted', async () => {
    mockValidateGroupCode.mockRejectedValueOnce(new Error('Not Existing code'));
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <WelcomePage />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: /Verify Group Code/i }));
    await user.type(screen.getByLabelText(/Group Code/i), 'WISH-BAD999');
    await user.click(screen.getByRole('button', { name: /Verify Group Code/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Not Existing code');
    });
  });

  it('prompts for Username and Password after a valid group code is entered', async () => {
    mockValidateGroupCode.mockResolvedValueOnce({
      exists: true,
      group: {
        id: 'g-1',
        name: 'Office Christmas Party',
        celebrationName: 'Christmas',
        celebrationDate: '2026-12-25',
        drawDate: '2026-12-15T12:00:00Z',
        priceMinPhp: 300,
        priceMaxPhp: 500,
        welcomeMessage: 'Ho ho ho!',
        drawLocked: false,
      },
    });
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <WelcomePage />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: /Verify Group Code/i }));
    await user.type(screen.getByLabelText(/Group Code/i), 'WISH-OK1234');
    await user.click(screen.getByRole('button', { name: /Verify Group Code/i }));

    await waitFor(() => {
      expect(screen.getByText('Office Christmas Party')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Join & Open Dashboard/i })).toBeInTheDocument();
    });
  });
});
