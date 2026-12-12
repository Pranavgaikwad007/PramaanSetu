# PramaanSetu — Design System & UI/UX Specification (Phase 1 Blueprint)

> Reference assets (preserved unchanged in `references/`):
> - Brand Logo: `references/logo.webp.png`
> - Primary Visual Reference: `references/ui-reference.png.jpeg`

## 1. Brand Identity

- **Name**: **PramaanSetu** (`Pramaan` in Deep Navy `#102E42`, `Setu` in Medical Teal `#176F70`)
- **Tagline**: `Verify • Share • Trust in Healthcare`
- **Logo Composition**: Medical document with red clinical cross + QR verification badge + teal verification shield over an arched bridge (*Setu*) and ECG pulse divider. Never alter, distort, or replace the supplied logo.

## 2. Color Palette

| Token | Hex | Usage |
| --- | --- | --- |
| `--color-periwinkle` | `#C3CCE2` | Soft lavender-blue atmospheric canvas, subtle hero backdrops, ambient blur accents |
| `--color-cloud` | `#F7F9FC` | Primary page background, subtle surface tint |
| `--color-navy` | `#102E42` | Display headings, primary dark pill CTAs, brand wordmark (`Pramaan`) |
| `--color-teal` | `#176F70` | Medical trust accents, verified status badges, brand wordmark (`Setu`), shield/health icons |
| `--color-royal` | `#2864D7` | Primary interactive action buttons, circular action icons, focus rings, active nav states |
| `--color-charcoal` | `#202630` | Body copy, table text, secondary labels |

### Semantic Status Colors (Healthcare-Minimal)
- **Verified / Active**: Medical Teal (`#176F70`) with soft `#E6F4F4` surface (avoid neon/excessive green)
- **Pending Anchor / Review**: Warm Amber (`#B45309`) on `#FEF3C7`
- **Tampered / Revoked / Denied**: Clinical Crimson (`#B91C1C`) on `#FEE2E2`

## 3. Typography

- **Headings / Display**: `Space Grotesk` (`500`, `600`, `700`), tight tracking (`-0.02em`), generous hierarchy inspired by `ui-reference.png.jpeg`.
- **Body / UI / Tables**: `Inter` (`400`, `500`, `600`), crisp legibility, tabular numerals (`tabular-nums`) for timestamps, verification IDs, and transaction hashes.

## 4. Visual Language (Derived from `ui-reference.png.jpeg`)

1. **Atmospheric Periwinkle Canvas + Frosted Glass Showcase**:
   - Soft `#C3CCE2` / `#E9EEF8` wash with subtle blurred deep-navy/royal-blue ambient orbs (`blur-3xl`, low opacity) behind a central white glassmorphic surface (`bg-white/80 backdrop-blur-xl border border-white/80 rounded-3xl`).
2. **Clean White Content Cards**:
   - Crisp white surfaces (`#FFFFFF`) on `#F7F9FC` / `#C3CCE2` backgrounds, `1px` subtle cool borders (`rgba(16, 46, 66, 0.08)`), minimal soft shadows (`0 8px 30px rgba(16, 46, 66, 0.05)`).
3. **Pill-Shaped Controls**:
   - Rounded pill buttons (`rounded-full`)—Deep Navy `#102E42` for high-emphasis hero CTAs and Royal Blue `#2864D7` for primary workflow actions (e.g., Verify Report, Share Consent).
4. **Floating Micro-Cards & Circular Icon Badges**:
   - Subtle floating status pills (verification state, QR scan shortcut, issuer badge) and soft periwinkle circular icon containers (`rounded-full bg-[#C3CCE2]/35 text-[#2864D7]`) using consistent **Lucide React** icons.
5. **Anti-Patterns to Avoid**:
   - No dark-mode neon crypto dashboards, no stock-chart/token aesthetics, no excessive multi-stop gradients, no generic cartoon illustrations, no heavy shadows.

## 5. Responsive Layout & Navigation Architecture (Phase 1)

- **Public Landing & Verifier Shell**: Minimal sticky top bar (Logo left, clean links center, pill CTA right), hero glassmorphic verification preview, 4-column responsive feature/service grid (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`).
- **Authenticated Workspace Shell**: Collapsible sidebar on desktop (`>= 1024px`), slide-over drawer on tablet/mobile (`< 1024px`), role-scoped navigation for Patient, Hospital/Lab, Doctor, and Super Admin.
- **Breakpoints**: Mobile (`375px+`), Tablet (`768px+`), Desktop (`1280px+`).
