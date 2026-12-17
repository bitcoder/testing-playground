import { bug, test } from './support/bug';
import { expect } from './support/fixtures';

// The five sample tasks are seeded relative to today, so tests pick tasks by title.
const DUE_TODAY = 'Renew car insurance';
const DONE_TASK = 'Water the plants';

test.describe('Tasks (Tally)', () => {
  test.beforeEach(async ({ tasks }) => {
    await tasks.goto();
  });

  bug('T1', 'a title made only of spaces is accepted', {
    description: 'A title made only of spaces is accepted.',
    buggy: async ({ tasks }) => {
      await tasks.add('   ');
      await expect(tasks.rows).toHaveCount(6);
      await expect(tasks.titleError).toBeEmpty();
    },
    fixed: async ({ tasks }) => {
      await tasks.add('   ');
      await expect(tasks.titleError).toHaveText('Give the task a title.');
      await expect(tasks.rows).toHaveCount(5);
    },
  });

  bug('T2', 'a task can be edited down to an empty title', {
    description: 'Editing a task down to an empty title is allowed.',
    buggy: async ({ tasks }) => {
      await tasks.editTitle(DONE_TASK, '');
      await expect(tasks.row(DONE_TASK)).toHaveCount(0);
      await expect(tasks.rows).toHaveCount(5); // the task is still there, just untitled
    },
    fixed: async ({ tasks }) => {
      await tasks.editTitle(DONE_TASK, '');
      await expect(tasks.row(DONE_TASK)).toHaveCount(1); // the old title is kept
    },
  });

  bug('T3', 'tasks due today are marked overdue', {
    description: 'Tasks due today are marked as overdue.',
    buggy: async ({ tasks }) => {
      await expect(tasks.row(DUE_TODAY)).toContainText('Overdue');
    },
    fixed: async ({ tasks }) => {
      await expect(tasks.row(DUE_TODAY)).not.toContainText('Overdue');
      await expect(tasks.row(DUE_TODAY)).toContainText('Due ');
    },
  });

  bug('T4', 'sorting by due date compares dates as text', {
    description: 'Sorting by due date compares dates as text in DD/MM format, so a task due later can come first.',
    buggy: async ({ tasks }) => {
      await tasks.add('Due later in 2030', '2030-02-02'); // 02/02/2030
      await tasks.add('Due sooner in 2030', '2030-01-15'); // 15/01/2030
      await expect(tasks.rows).toHaveCount(7);
      await tasks.sortBy('Due date');
      // 02/02/2030 sorts before 15/01/2030 as text, so the later task comes first
      await expect(tasks.rows.locator('.ti').filter({ hasText: /^Due (sooner|later) in 2030$/ })).toHaveText(['Due later in 2030', 'Due sooner in 2030']);
    },
    fixed: async ({ tasks }) => {
      await tasks.add('Due later in 2030', '2030-02-02');
      await tasks.add('Due sooner in 2030', '2030-01-15');
      await expect(tasks.rows).toHaveCount(7);
      await tasks.sortBy('Due date');
      await expect(tasks.rows.locator('.ti').filter({ hasText: /^Due (sooner|later) in 2030$/ })).toHaveText(['Due sooner in 2030', 'Due later in 2030']);
    },
  });

  bug('T5', 'the "tasks left" counter does not update after a delete', {
    description: 'The "tasks left" counter doesn\'t update after a delete.',
    buggy: async ({ tasks }) => {
      await expect(tasks.left).toHaveText('4 tasks left');
      await tasks.remove(DUE_TODAY);
      await expect(tasks.rows).toHaveCount(4);
      await expect(tasks.left).toHaveText('4 tasks left'); // should be 3
    },
    fixed: async ({ tasks }) => {
      await expect(tasks.left).toHaveText('4 tasks left');
      await tasks.remove(DUE_TODAY);
      await expect(tasks.rows).toHaveCount(4);
      await expect(tasks.left).toHaveText('3 tasks left');
    },
  });

  bug('T6', 'search only matches the start of a title', {
    description: 'Search only matches the start of a title.',
    buggy: async ({ tasks }) => {
      await tasks.search('insurance');
      await expect(tasks.rows).toHaveText(['No tasks match.']);
    },
    fixed: async ({ tasks }) => {
      await tasks.search('insurance');
      await expect(tasks.rows).toHaveCount(1);
      await expect(tasks.row(DUE_TODAY)).toBeVisible();
    },
  });
});
