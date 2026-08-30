import { render, screen } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { LoginPage } from './LoginPage'
import { AuthProvider } from '../../store/AuthContext'
import { describe, it, expect, vi } from 'vitest'

vi.mock('../../api/endpoints', () => ({
  authApi: {
    refresh: vi.fn().mockRejectedValue(new Error('No token')),
    me: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
  },
}))

describe('LoginPage Component', () => {
  it('renders login form with email and password inputs', () => {
    render(
      <AuthProvider>
        <BrowserRouter>
          <LoginPage />
        </BrowserRouter>
      </AuthProvider>
    )

    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument()
  })
})
