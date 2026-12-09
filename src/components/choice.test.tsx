import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Choice } from './shared'

describe('anchored dropdown picker', () => {
  it('shows the full bank name and applies selection without a second search input', async () => {
    const user = userEvent.setup(),
      onChange = vi.fn()
    render(
      <Choice
        label="銀行／金融機構"
        value="004"
        onChange={onChange}
        options={[
          { value: '004', label: '004 · 臺灣銀行' },
          { value: '700', label: '700 · 中華郵政股份有限公司' },
        ]}
      />,
    )
    await user.click(screen.getByRole('combobox', { name: '銀行／金融機構' }))
    expect((await screen.findByRole('listbox')).closest('[data-slot="select-content"]')).toHaveClass(
      'choice-popup',
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    await user.click(screen.getByRole('option', { name: '700 · 中華郵政股份有限公司' }))
    expect(onChange).toHaveBeenCalledWith('700')
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())
  })
})
