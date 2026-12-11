import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Star } from 'lucide-react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  Avatar,
  Button,
  Chip,
  Dialog,
  DialogClose,
  DialogContent,
  DialogFullscreen,
  DialogTrigger,
  IconButton,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  ProgressBar,
  SegmentedControl,
  Skeleton,
  SkeletonGroup,
  SidebarItem,
  Switch,
  TextField,
  Thumbnail,
  TooltipProvider,
  initials,
} from '../index';

const withTooltips = (ui: React.ReactElement) => render(<TooltipProvider>{ui}</TooltipProvider>);

describe('Button', () => {
  it('is a non-submitting button by default', () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('type', 'button');
  });

  it('can style a link instead', () => {
    render(
      <Button asChild variant="primary">
        <a href="/x">Go</a>
      </Button>,
    );
    expect(screen.getByRole('link', { name: 'Go' })).toHaveClass('button', 'primary');
  });
});

describe('IconButton', () => {
  it('exposes its label and toggle state', async () => {
    const onClick = vi.fn();
    withTooltips(<IconButton label="Favorite" icon={<Star />} pressed onClick={onClick} />);
    const button = screen.getByRole('button', { name: 'Favorite' });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe('TextField', () => {
  it('links label, hint and error to the input', () => {
    const { rerender } = render(<TextField label="Name" hint="Shown to guests" />);
    const input = screen.getByLabelText('Name');
    expect(input).toHaveAccessibleDescription('Shown to guests');
    rerender(<TextField label="Name" error="Required" />);
    expect(screen.getByLabelText('Name')).toBeInvalid();
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Required');
  });
});

describe('Chip', () => {
  it('is static text unless clickable', async () => {
    const onClick = vi.fn();
    const { rerender } = render(<Chip>Kyoto</Chip>);
    expect(screen.queryByRole('button')).toBeNull();
    rerender(
      <Chip onClick={onClick} selected>
        Alice
      </Chip>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Alice', pressed: true }));
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Switch', () => {
  it('toggles with its label', async () => {
    const onChange = vi.fn();
    render(<Switch label="Allow download" onCheckedChange={onChange} />);
    await userEvent.click(screen.getByRole('switch', { name: 'Allow download' }));
    expect(onChange).toHaveBeenCalledWith(true);
  });
});

describe('SegmentedControl', () => {
  function Harness() {
    const [value, setValue] = useState<'grid' | 'list'>('grid');
    return (
      <SegmentedControl
        label="View"
        value={value}
        onValueChange={setValue}
        segments={[
          { value: 'grid', label: 'Grid' },
          { value: 'list', label: 'List' },
        ]}
      />
    );
  }

  it('is reachable with Tab and navigable with arrow keys', async () => {
    render(
      <>
        <button type="button">Before</button>
        <Harness />
      </>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Before' }));
    await userEvent.tab();
    expect(screen.getByRole('radio', { name: 'Grid' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'List' })).toHaveFocus();
    expect(screen.getByRole('radio', { name: 'List' })).toBeChecked();
  });

  it('always keeps one segment selected', async () => {
    render(<Harness />);
    const grid = screen.getByRole('radio', { name: 'Grid' });
    await userEvent.click(grid);
    expect(grid).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'List' }));
    expect(screen.getByRole('radio', { name: 'List' })).toBeChecked();
  });
});

describe('Dialog', () => {
  it('opens, traps focus and closes with Escape', async () => {
    render(
      <Dialog>
        <DialogTrigger asChild>
          <Button>Delete</Button>
        </DialogTrigger>
        <DialogContent
          title="Move to trash?"
          description="You can restore it from Immich for 30 days."
          actions={
            <DialogClose asChild>
              <Button>Cancel</Button>
            </DialogClose>
          }
        />
      </Dialog>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('dialog', { name: 'Move to trash?' });
    expect(dialog).toHaveAccessibleDescription('You can restore it from Immich for 30 days.');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});

describe('DialogFullscreen', () => {
  it('is a named modal that closes with Escape', async () => {
    const onOpenChange = vi.fn();
    render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogFullscreen title="Photo viewer">
          <button type="button">Next</button>
        </DialogFullscreen>
      </Dialog>,
    );
    expect(screen.getByRole('dialog', { name: 'Photo viewer' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe('Menu', () => {
  it('runs the selected action', async () => {
    const onSelect = vi.fn();
    render(
      <Menu>
        <MenuTrigger asChild>
          <Button>More</Button>
        </MenuTrigger>
        <MenuContent>
          <MenuItem onSelect={onSelect}>Download</MenuItem>
          <MenuItem destructive disabled>
            Delete
          </MenuItem>
        </MenuContent>
      </Menu>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'More' }));
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toHaveAttribute('data-disabled');
    await userEvent.click(screen.getByRole('menuitem', { name: 'Download' }));
    expect(onSelect).toHaveBeenCalled();
  });
});

describe('Thumbnail', () => {
  it('describes the photo and its selection state', () => {
    const { rerender } = render(<Thumbnail src="/x.jpg" alt="Photo, 3 April 2024, Tokyo" />);
    expect(screen.getByRole('img', { name: 'Photo, 3 April 2024, Tokyo' })).toBeInTheDocument();
    expect(screen.getByRole('button')).not.toHaveAttribute('aria-pressed');
    rerender(<Thumbnail src="/x.jpg" alt="Video" duration="0:12" selected />);
    expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('0:12')).toBeInTheDocument();
  });
});

describe('SidebarItem', () => {
  it('renders the given link with icon, label and current state', () => {
    render(
      <ul>
        <SidebarItem icon={<Star />} label="Favorites" count={4} active>
          <a href="/favorites" />
        </SidebarItem>
      </ul>,
    );
    const link = screen.getByRole('link', { name: /Favorites/ });
    expect(link).toHaveAttribute('href', '/favorites');
    expect(link).toHaveAttribute('aria-current', 'page');
    expect(link).toHaveTextContent('4');
  });
});

describe('ProgressBar', () => {
  it('clamps and reports progress', () => {
    const { rerender } = render(<ProgressBar label="Upload" value={1.4} />);
    expect(screen.getByRole('progressbar', { name: 'Upload' })).toHaveAttribute('aria-valuenow', '100');
    rerender(<ProgressBar label="Upload" />);
    expect(screen.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow');
  });
});

describe('Skeleton', () => {
  it('is one labelled loading region, its blocks hidden from screen readers', () => {
    const { container } = render(
      <SkeletonGroup label="Chargement des albums">
        <Skeleton />
        <Skeleton circle />
      </SkeletonGroup>,
    );
    const region = screen.getByRole('status', { name: 'Chargement des albums' });
    expect(region).toHaveAttribute('aria-busy', 'true');
    expect(container.querySelectorAll('[aria-hidden]')).toHaveLength(2);
  });
});

describe('Avatar', () => {
  it('shows initials when there is no picture', () => {
    render(<Avatar name="Camille Martin" />);
    expect(screen.getByLabelText('Camille Martin')).toHaveTextContent('CM');
  });

  it('computes initials from the first and last words', () => {
    expect(initials('Jean Paul Sartre')).toBe('JS');
    expect(initials('Léa')).toBe('L');
    expect(initials('  ')).toBe('');
  });
});
