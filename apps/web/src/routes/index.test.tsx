import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router';
import HomePage from './index';

describe('HomePage', () => {
  it('renders the homepage', () => {
    render(
      <BrowserRouter>
        <HomePage />
      </BrowserRouter>,
    );

    expect(screen.getByText('Workflow App - No-Code Image Processing')).toBeInTheDocument();
  });
});
