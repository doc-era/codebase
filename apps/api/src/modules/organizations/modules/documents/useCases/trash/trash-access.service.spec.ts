import { TrashVisibility } from './trash-access.service';

const folders = new Map([
  // Open folder at the root
  ['open', { parentFolderId: null, departmentIds: [] }],
  // Finance-only folder, and an unrestricted folder inside it
  ['finance', { parentFolderId: null, departmentIds: ['dep-finance'] }],
  ['finance-sub', { parentFolderId: 'finance', departmentIds: [] }],
  // HR folder inside the open one
  ['hr', { parentFolderId: 'open', departmentIds: ['dep-hr'] }],
  // Corrupt data: a parent cycle
  ['loop-a', { parentFolderId: 'loop-b', departmentIds: [] }],
  ['loop-b', { parentFolderId: 'loop-a', departmentIds: [] }],
]);

describe('TrashVisibility', () => {
  const hrMember = new TrashVisibility(new Set(['dep-hr']), folders);
  const financeMember = new TrashVisibility(new Set(['dep-finance']), folders);

  it('shows unrestricted items at the root and in open folders', () => {
    expect(hrMember.canSeeFolder('open')).toBe(true);
    expect(hrMember.canSeeDocument({ folderId: null, departmentIds: [] })).toBe(
      true,
    );
    expect(
      hrMember.canSeeDocument({ folderId: 'open', departmentIds: [] }),
    ).toBe(true);
  });

  it('hides items restricted to departments the member is not in', () => {
    expect(hrMember.canSeeFolder('finance')).toBe(false);
    expect(
      hrMember.canSeeDocument({
        folderId: null,
        departmentIds: ['dep-finance'],
      }),
    ).toBe(false);
  });

  it('hides unrestricted items that sit inside a restricted folder', () => {
    expect(hrMember.canSeeFolder('finance-sub')).toBe(false);
    expect(
      hrMember.canSeeDocument({ folderId: 'finance-sub', departmentIds: [] }),
    ).toBe(false);
    expect(financeMember.canSeeFolder('finance-sub')).toBe(true);
  });

  it('requires both the item and every folder above it to pass', () => {
    // HR document inside the HR folder: visible to HR only
    const doc = { folderId: 'hr', departmentIds: ['dep-hr'] };
    expect(hrMember.canSeeDocument(doc)).toBe(true);
    expect(financeMember.canSeeDocument(doc)).toBe(false);
    // Finance document inside the HR folder: nobody here passes both
    const mixed = { folderId: 'hr', departmentIds: ['dep-finance'] };
    expect(hrMember.canSeeDocument(mixed)).toBe(false);
    expect(financeMember.canSeeDocument(mixed)).toBe(false);
  });

  it('gives the same answer when asked again (memoized chain)', () => {
    const v = new TrashVisibility(new Set(['dep-hr']), folders);
    expect(v.canSeeFolder('finance-sub')).toBe(false);
    expect(v.canSeeFolder('finance')).toBe(false);
    expect(v.canSeeFolder('hr')).toBe(true);
    expect(v.canSeeFolder('open')).toBe(true);
  });

  it('shows nothing to someone who is not a member', () => {
    const outsider = new TrashVisibility(null, folders);
    expect(outsider.canSeeFolder('open')).toBe(false);
    expect(outsider.canSeeDocument({ folderId: null, departmentIds: [] })).toBe(
      false,
    );
  });

  it('treats a folder missing from the database as not restricting', () => {
    expect(
      hrMember.canSeeDocument({ folderId: 'gone', departmentIds: [] }),
    ).toBe(true);
  });

  it('stops on a parent cycle and hides the item', () => {
    expect(hrMember.canSeeFolder('loop-a')).toBe(false);
  });
});
