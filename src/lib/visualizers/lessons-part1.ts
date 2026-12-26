import {
  buildArrayIsoScene,
  buildDualRowIsoScene,
  buildLinkedListIsoScene,
  buildTreeOrGraphIsoScene,
  type VisualLesson,
} from './scene-builders';

// Standard balanced BST coordinates on the isometric floor: [50, 30, 70, 20, 40, 60, 80]
const BST_BASE_NODES = [
  { id: '50', gx: 2.4, gy: 0.2, label: '50' },
  { id: '30', gx: 0.8, gy: 2.0, label: '30' },
  { id: '70', gx: 4.2, gy: 2.0, label: '70' },
  { id: '20', gx: 0.0, gy: 3.6, label: '20' },
  { id: '40', gx: 1.8, gy: 3.6, label: '40' },
  { id: '60', gx: 3.4, gy: 3.6, label: '60' },
  { id: '80', gx: 5.2, gy: 3.6, label: '80' },
];

const BST_BASE_EDGES = [
  { from: '50', to: '30' },
  { from: '50', to: '70' },
  { from: '30', to: '20' },
  { from: '30', to: '40' },
  { from: '70', to: '60' },
  { from: '70', to: '80' },
];

export const LESSONS_PART_1: VisualLesson[] = [
  // ═══════════════════════════════════════════════════════════════════════
  // CHAPTER 01 · FOUNDATIONS
  // ═══════════════════════════════════════════════════════════════════════
  {
    slug: 'big-o',
    chapterNo: '01',
    chapterTitle: 'Foundations',
    title: 'Big-O Growth Platforms',
    tagline: 'How step count scales when input size n doubles.',
    level: 'Beginner',
    timeComplexity: 'O(1) … O(n²)',
    spaceComplexity: 'O(1)',
    javaLines: [
      '// Input size n = 8 items',
      'int direct = arr[0];                 // O(1): 1 step always',
      'int idx = Arrays.binarySearch(arr,x);// O(log n): 3 halvings',
      'for (int v : arr) sum += v;          // O(n): 8 steps',
      'for (int a : arr)                    // O(n²): 64 pairs',
      '  for (int b : arr) pairs++;',
    ],
    pseudoLines: [
      'given n = 8 items:',
      '  O(1)     → read arr[0]         (1 step)',
      '  O(log n) → halve search space  (3 steps)',
      '  O(n)     → scan every item     (8 steps)',
      '  O(n²)    → compare every pair  (64 steps)',
    ],
    steps: [
      {
        title: 'Four growth rates',
        phase: 'CONCEPT',
        narrative:
          'Big-O does not measure milliseconds on one laptop—it counts how the number of operations grows as input size n grows. Here each tower height represents work done for n = 8.',
        insight: {
          kind: 'Key Intuition',
          text: 'At n = 8 the gap already looks dramatic (1 vs 64). At n = 10,000, O(log n) takes 14 steps while O(n²) takes 100,000,000.',
        },
        javaFocusLines: [1],
        pseudoFocusLines: [1],
        metrics: [
          { label: 'Input size (n)', value: 8 },
          { label: 'Fastest class', value: 'O(1)' },
        ],
        scene: buildArrayIsoScene({
          values: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'],
          subLabels: ['1 step', '3 steps', '8 steps', '64 steps'],
          heights: [16, 28, 46, 86],
          active: [0, 1, 2, 3],
          caption: 'Work towers for n = 8 across the 4 core complexity classes',
        }),
      },
      {
        title: 'O(1) Constant',
        phase: 'OPERATION',
        narrative:
          'Reading arr[0] or looking up a HashMap key jumps straight to a computed memory offset. Whether the array holds 8 items or 8 million, it takes 1 step.',
        insight: {
          kind: 'Cost',
          text: 'Flat forever: doubling n adds zero extra steps.',
        },
        javaFocusLines: [2],
        pseudoFocusLines: [2],
        metrics: [
          { label: 'Input size (n)', value: 8 },
          { label: 'Steps taken', value: 1, highlight: true },
        ],
        scene: buildArrayIsoScene({
          values: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'],
          subLabels: ['1 step', '3 steps', '8 steps', '64 steps'],
          heights: [16, 28, 46, 86],
          lifted: [0],
          dimmed: [1, 2, 3],
          blockCallouts: { 0: { text: '1 step for any n', tone: 'emerald' } },
          caption: 'O(1) array index & hash lookup ignore n completely',
        }),
      },
      {
        title: 'O(log n) Halving',
        phase: 'PRUNE',
        narrative:
          'Binary search and balanced BSTs throw away half of the remaining items on every comparison: 8 → 4 → 2 → 1 takes only 3 steps.',
        insight: {
          kind: 'Notice',
          text: 'Doubling n from 8 to 16 adds just ONE extra step (3 → 4).',
        },
        javaFocusLines: [3],
        pseudoFocusLines: [3],
        metrics: [
          { label: 'Input size (n)', value: 8 },
          { label: 'Steps taken', value: 3, highlight: true },
        ],
        scene: buildArrayIsoScene({
          values: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'],
          subLabels: ['1 step', '3 steps', '8 steps', '64 steps'],
          heights: [16, 28, 46, 86],
          lifted: [1],
          dimmed: [0, 2, 3],
          blockCallouts: { 1: { text: '8 → 4 → 2 → 1 (3 steps)', tone: 'accent' } },
          caption: 'Logarithmic algorithms cut the problem in half each step',
        }),
      },
      {
        title: 'O(n) vs O(n²) Wall',
        phase: 'RESULT',
        narrative:
          'A single pass touches each element once (8 steps). Nesting a second loop checks all n × n = 64 pairs—the primary reason brute-force TLEs in interviews.',
        insight: {
          kind: 'Invariant',
          text: 'Most DSA patterns (Two Pointers, Sliding Window, HashMap, Monotonic Stack) exist to collapse O(n²) towers down to O(n).',
        },
        javaFocusLines: [4, 5, 6],
        pseudoFocusLines: [4, 5],
        metrics: [
          { label: 'Single pass O(n)', value: 8 },
          { label: 'Nested loops O(n²)', value: 64, highlight: true },
        ],
        scene: buildArrayIsoScene({
          values: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'],
          subLabels: ['1 step', '3 steps', '8 steps', '64 steps'],
          heights: [16, 28, 46, 86],
          active: [2],
          danger: [3],
          dimmed: [0, 1],
          blockCallouts: {
            2: { text: 'O(n) = 8', tone: 'emerald' },
            3: { text: 'n × n = 64!', tone: 'rose' },
          },
          caption: 'Replacing nested loops with a linear invariant saves 56 steps even at n = 8',
        }),
      },
    ],
  },

  {
    slug: 'recursion',
    legacyAliases: ['recursion'],
    chapterNo: '01',
    chapterTitle: 'Foundations',
    title: 'Recursion & Call Stack',
    tagline: 'Every recursive call pauses and stacks a frame until the base case.',
    level: 'Beginner',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(n) stack',
    javaLines: [
      'int factorial(int n) {',
      '  if (n <= 1) return 1;          // Base case stops growth',
      '  int sub = factorial(n - 1);    // Pause & push child frame',
      '  return n * sub;                // Unwind & multiply',
      '}',
    ],
    pseudoLines: [
      'factorial(n):',
      '  if n ≤ 1: return 1',
      '  sub ← factorial(n − 1)',
      '  return n × sub',
    ],
    steps: [
      {
        title: 'Push frames down',
        phase: 'SETUP',
        narrative:
          'Calling factorial(4) cannot multiply 4 × factorial(3) yet because factorial(3) is unknown. Java pauses factorial(4) on the call stack and pushes factorial(3), then (2), down to (1).',
        insight: {
          kind: 'Key Intuition',
          text: 'Recursion is not magic—it uses the JVM call stack as a LIFO tray of paused local variables.',
        },
        javaFocusLines: [1, 3],
        pseudoFocusLines: [1, 3],
        metrics: [
          { label: 'Active stack depth', value: 4, highlight: true },
          { label: 'Base case reached', value: 'No' },
        ],
        scene: buildLinkedListIsoScene({
          showRightNull: false,
          nodes: [
            { val: 'f(4)', tone: 'visited', pointers: ['caller'] },
            { val: 'f(3)', tone: 'visited' },
            { val: 'f(2)', tone: 'visited' },
            { val: 'f(1)', tone: 'active', lifted: true, pointers: ['top'], callout: 'push depth = 4' },
          ],
          links: [
            { from: 0, to: 1, state: 'neutral', label: 'calls' },
            { from: 1, to: 2, state: 'neutral', label: 'calls' },
            { from: 2, to: 3, state: 'active', label: 'calls' },
          ],
          caption: 'Call stack grows 4 frames deep waiting on factorial(1)',
        }),
      },
      {
        title: 'Hit base case',
        phase: 'OPERATION',
        narrative:
          'At n = 1, the condition (n <= 1) is true! Instead of pushing factorial(0), factorial(1) immediately returns 1 and pops off the stack.',
        insight: {
          kind: 'Invariant',
          text: 'Without a reachable base case, frames push forever until StackOverflowError.',
        },
        javaFocusLines: [2],
        pseudoFocusLines: [2],
        metrics: [
          { label: 'Returning frame', value: 'f(1) → 1', highlight: true },
          { label: 'Frames waiting', value: 3 },
        ],
        scene: buildLinkedListIsoScene({
          showRightNull: false,
          nodes: [
            { val: 'f(4)', tone: 'visited' },
            { val: 'f(3)', tone: 'visited' },
            { val: 'f(2)', tone: 'active', pointers: ['waiting'] },
            { val: '1', tone: 'matched', lifted: true, callout: 'base case → return 1', calloutTone: 'emerald' },
          ],
          links: [
            { from: 0, to: 1, state: 'neutral' },
            { from: 1, to: 2, state: 'neutral' },
            { from: 3, to: 2, state: 'chosen', label: 'returns 1' },
          ],
          caption: 'Base case stops recursion and hands 1 back to f(2)',
        }),
      },
      {
        title: 'Unwind & multiply',
        phase: 'OPERATION',
        narrative:
          'Now each paused frame wakes up in reverse (LIFO) order: f(2) returns 2 × 1 = 2 to f(3), and f(3) returns 3 × 2 = 6 up to f(4).',
        javaFocusLines: [4],
        pseudoFocusLines: [4],
        metrics: [
          { label: 'f(2) returned', value: 2 },
          { label: 'f(3) returned', value: '3 × 2 = 6', highlight: true },
        ],
        scene: buildLinkedListIsoScene({
          showRightNull: false,
          nodes: [
            { val: 'f(4)', tone: 'active', pointers: ['resuming'] },
            { val: '6', tone: 'matched', lifted: true, callout: '3 × 2 = 6', calloutTone: 'emerald' },
            { val: '2', tone: 'muted' },
            { val: '1', tone: 'muted' },
          ],
          links: [
            { from: 1, to: 0, state: 'chosen', label: 'returns 6' },
            { from: 2, to: 1, state: 'skipped' },
            { from: 3, to: 2, state: 'skipped' },
          ],
          caption: 'Popped frames fade away as results bubble back toward f(4)',
        }),
      },
      {
        title: 'Final result 24',
        phase: 'RESULT',
        narrative:
          'f(4) multiplies 4 × 6 = 24 and pops the final frame. Total work: 4 pushes and 4 pops — O(n) time and O(n) stack memory.',
        javaFocusLines: [4],
        pseudoFocusLines: [4],
        metrics: [
          { label: 'Final answer', value: 24, highlight: true },
          { label: 'Peak stack space', value: 'O(n) = 4' },
        ],
        scene: buildLinkedListIsoScene({
          showRightNull: false,
          nodes: [
            { val: '24', tone: 'matched', lifted: true, pointers: ['result'], callout: '4 × 6 = 24 ✓', calloutTone: 'emerald' },
          ],
          links: [],
          caption: 'Stack is completely empty after f(4) returns 24',
        }),
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════
  // CHAPTER 02 · ARRAYS & SLIDING WINDOW
  // ═══════════════════════════════════════════════════════════════════════
  {
    slug: 'two-pointers',
    chapterNo: '02',
    chapterTitle: 'Arrays & Sliding Window',
    title: 'Two Pointers (Sorted Two Sum)',
    tagline: 'Pinch from both ends of a sorted array to eliminate n − 1 pairs per step.',
    level: 'Beginner',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
    javaLines: [
      'int[] twoSumSorted(int[] nums, int target) {',
      '  int left = 0, right = nums.length - 1;',
      '  while (left < right) {',
      '    int sum = nums[left] + nums[right];',
      '    if (sum == target) return new int[]{left, right};',
      '    if (sum > target) right--;   // Sum too big → drop largest',
      '    else left++;                 // Sum too small → drop smallest',
      '  }',
      '  return new int[]{-1, -1};',
      '}',
    ],
    pseudoLines: [
      'twoSumSorted(nums, target = 9):',
      '  left ← 0, right ← n − 1',
      '  while left < right:',
      '    sum ← nums[left] + nums[right]',
      '    if sum = target: return (left, right)',
      '    if sum > target: right ← right − 1',
      '    else: left ← left + 1',
    ],
    steps: [
      {
        title: 'Place outer pointers',
        phase: 'SETUP',
        narrative:
          'We want two numbers in sorted [2, 3, 6, 11, 15] that add to target = 9. Start left at the smallest item (2) and right at the largest (15).',
        insight: {
          kind: 'Notice',
          text: 'Because the array is sorted, moving left++ strictly increases the sum and moving right-- strictly decreases it.',
        },
        javaFocusLines: [2, 4],
        pseudoFocusLines: [2, 4],
        metrics: [
          { label: 'Target', value: 9 },
          { label: 'Current sum', value: '2 + 15 = 17', highlight: true },
        ],
        scene: buildArrayIsoScene({
          values: [2, 3, 6, 11, 15],
          lifted: [0, 4],
          pointers: { 0: ['left'], 4: ['right'] },
          windowRange: { start: 0, end: 4, label: 'search range [0..4]' },
          floatingCallout: { index: 2, text: '2 + 15 = 17 (> 9)', tone: 'accent' },
          caption: 'Sum 17 exceeds target 9 — 15 is too large even when paired with the minimum 2',
        }),
      },
      {
        title: 'Shrink right twice',
        phase: 'PRUNE',
        narrative:
          '17 > 9, so 15 can never be part of the answer—we step right-- to 11 (2 + 11 = 13 > 9), then step right-- again to 6.',
        insight: {
          kind: 'Cost',
          text: 'Each pointer move eliminates an entire row/column of pairs in O(1) time.',
        },
        javaFocusLines: [6],
        pseudoFocusLines: [6],
        metrics: [
          { label: 'Pruned elements', value: '15, 11' },
          { label: 'New sum', value: '2 + 6 = 8', highlight: true },
        ],
        scene: buildArrayIsoScene({
          values: [2, 3, 6, 11, 15],
          lifted: [0, 2],
          dimmed: [3, 4],
          pointers: { 0: ['left'], 2: ['right'] },
          windowRange: { start: 0, end: 2, label: 'active [0..2]' },
          floatingCallout: { index: 1, text: '2 + 6 = 8 (< 9)', tone: 'accent' },
          caption: 'Indices 3 and 4 are permanently eliminated and dimmed',
        }),
      },
      {
        title: 'Advance left → Match!',
        phase: 'RESULT',
        narrative:
          'Now 2 + 6 = 8 is smaller than 9, so 2 is too small. Stepping left++ to index 1 gives 3 + 6 = 9 — exact match in 4 comparisons instead of 10!',
        javaFocusLines: [5, 7],
        pseudoFocusLines: [5, 7],
        metrics: [
          { label: 'Matched indices', value: '[1, 2]', highlight: true },
          { label: 'Extra memory', value: 'O(1)' },
        ],
        scene: buildArrayIsoScene({
          values: [2, 3, 6, 11, 15],
          lifted: [1, 2],
          matched: [1, 2],
          dimmed: [0, 3, 4],
          pointers: { 1: ['left'], 2: ['right'] },
          windowRange: { start: 1, end: 2, label: 'match [1, 2]', tone: 'emerald' },
          floatingCallout: { index: 1.5, text: '3 + 6 = 9 ✓', tone: 'emerald' },
          caption: 'Converged on nums[1] + nums[2] = 9 in one linear pinch',
        }),
      },
    ],
  },

  {
    slug: 'sliding-window',
    chapterNo: '02',
    chapterTitle: 'Arrays & Sliding Window',
    title: 'Sliding Window (Fixed Size k)',
    tagline: 'Subtract the item leaving, add the item entering—never re-sum the middle.',
    level: 'Beginner',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
    javaLines: [
      'int maxWindowSum(int[] nums, int k) {',
      '  int sum = 0;',
      '  for (int i = 0; i < k; i++) sum += nums[i];',
      '  int best = sum;',
      '  for (int r = k; r < nums.length; r++) {',
      '    sum = sum - nums[r - k] + nums[r]; // O(1) slide!',
      '    best = Math.max(best, sum);',
      '  }',
      '  return best;',
      '}',
    ],
    pseudoLines: [
      'maxWindowSum(nums, k = 3):',
      '  sum ← sum of first k items',
      '  best ← sum',
      '  for each new right edge r from k to n − 1:',
      '    sum ← sum − item leaving + item entering',
      '    best ← max(best, sum)',
      '  return best',
    ],
    steps: [
      {
        title: 'First window [0..2]',
        phase: 'SETUP',
        narrative:
          'To find the best 3-element window in [2, 7, 1, 8, 3, 5], we sum the first k = 3 blocks once: 2 + 7 + 1 = 10.',
        insight: {
          kind: 'Key Intuition',
          text: 'The lifted blocks sit on a physical k = 3 rail. Everything inside the rail is already accounted for in sum.',
        },
        javaFocusLines: [2, 3, 4],
        pseudoFocusLines: [2, 3],
        metrics: [
          { label: 'Window sum', value: 10, highlight: true },
          { label: 'Best so far', value: 10 },
        ],
        scene: buildArrayIsoScene({
          values: [2, 7, 1, 8, 3, 5],
          lifted: [0, 1, 2],
          dimmed: [3, 4, 5],
          windowRange: { start: 0, end: 2, label: 'window [0..2]' },
          floatingCallout: { index: 1, text: '2 + 7 + 1 = 10', tone: 'accent' },
          caption: 'Initial window of size k = 3 lifted above the floor',
        }),
      },
      {
        title: 'Slide to [1..3]',
        phase: 'SLIDE',
        narrative:
          'Slide the rail 1 step right: index 0 (value 2) drops out the back and index 3 (value 8) steps in the front. Notice 7 and 1 stay inside—we never add them again!',
        insight: {
          kind: 'Invariant',
          text: '10 − 2 + 8 = 16 takes 2 arithmetic ops whether k is 3 or 300,000.',
        },
        javaFocusLines: [5, 6, 7],
        pseudoFocusLines: [4, 5, 6],
        metrics: [
          { label: 'Window sum', value: '10 − 2 + 8 = 16', highlight: true },
          { label: 'Best so far', value: 16, highlight: true },
        ],
        scene: buildArrayIsoScene({
          values: [2, 7, 1, 8, 3, 5],
          lifted: [1, 2, 3],
          visited: [0],
          dimmed: [4, 5],
          pointers: { 0: ['−leave'], 3: ['+enter'] },
          windowRange: { start: 1, end: 3, label: 'window [1..3]' },
          floatingCallout: { index: 2, text: '10 − 2 + 8 = 16', tone: 'emerald' },
          caption: 'Block [0]=2 drops back to floor while [3]=8 lifts into the window',
        }),
      },
      {
        title: 'Slide to [2..4]',
        phase: 'SLIDE',
        narrative:
          'Slide right again: 7 leaves and 3 enters, updating sum = 16 − 7 + 3 = 12. Best stays 16.',
        javaFocusLines: [6, 7],
        pseudoFocusLines: [5, 6],
        metrics: [
          { label: 'Window sum', value: '16 − 7 + 3 = 12' },
          { label: 'Best so far', value: 16, highlight: true },
        ],
        scene: buildArrayIsoScene({
          values: [2, 7, 1, 8, 3, 5],
          lifted: [2, 3, 4],
          visited: [0, 1],
          dimmed: [5],
          pointers: { 1: ['−7'], 4: ['+3'] },
          windowRange: { start: 2, end: 4, label: 'window [2..4]' },
          floatingCallout: { index: 3, text: '16 − 7 + 3 = 12', tone: 'accent' },
          caption: 'Sums seen so far: [10, 16, 12]',
        }),
      },
      {
        title: 'Final slide [3..5]',
        phase: 'RESULT',
        narrative:
          'One last slide: 1 leaves and 5 enters, giving 12 − 1 + 5 = 16. Across the entire array each block entered once and left once — O(n) total work.',
        javaFocusLines: [6, 7, 9],
        pseudoFocusLines: [5, 6, 7],
        metrics: [
          { label: 'All window sums', value: '10, 16, 12, 16' },
          { label: 'Maximum sum', value: 16, highlight: true },
        ],
        scene: buildArrayIsoScene({
          values: [2, 7, 1, 8, 3, 5],
          lifted: [3, 4, 5],
          matched: [3, 4, 5],
          visited: [0, 1, 2],
          windowRange: { start: 3, end: 5, label: 'best = 16 ✓', tone: 'emerald' },
          floatingCallout: { index: 4, text: '12 − 1 + 5 = 16 (Best!)', tone: 'emerald' },
          caption: 'Completed in 1 linear pass with zero redundant additions',
        }),
      },
    ],
  },

  {
    slug: 'kadane',
    chapterNo: '02',
    chapterTitle: 'Arrays & Sliding Window',
    title: "Kadane's Maximum Subarray",
    tagline: 'A negative prefix only drags future sums down—drop it immediately.',
    level: 'Intermediate',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
    javaLines: [
      'int maxSubArray(int[] nums) {',
      '  int curr = nums[0], best = nums[0];',
      '  for (int i = 1; i < nums.length; i++) {',
      '    curr = Math.max(nums[i], curr + nums[i]); // Extend or restart',
      '    best = Math.max(best, curr);',
      '  }',
      '  return best;',
      '}',
    ],
    pseudoLines: [
      'kadane(nums):',
      '  curr ← nums[0], best ← nums[0]',
      '  for i from 1 to n − 1:',
      '    if curr < 0: restart curr ← nums[i]',
      '    else: extend curr ← curr + nums[i]',
      '    best ← max(best, curr)',
    ],
    steps: [
      {
        title: 'Negative baggage',
        phase: 'CONCEPT',
        narrative:
          'In [−2, 1, −3, 4, −1, 2, 1], index 0 starts with curr = −2. When we reach nums[1] = 1, carrying −2 would give −1, whereas starting fresh at 1 gives +1!',
        insight: {
          kind: 'Invariant',
          text: 'Any prefix whose sum is negative (< 0) can never help any subarray to its right.',
        },
        javaFocusLines: [2, 4],
        pseudoFocusLines: [2, 4],
        metrics: [
          { label: 'Running sum (curr)', value: 1, highlight: true },
          { label: 'Best sum', value: 1 },
        ],
        scene: buildArrayIsoScene({
          values: [-2, 1, -3, 4, -1, 2, 1],
          dimmed: [0, 2, 3, 4, 5, 6],
          lifted: [1],
          pointers: { 0: ['dropped'], 1: ['restart'] },
          windowRange: { start: 1, end: 1, label: 'curr = 1' },
          floatingCallout: { index: 1, text: 'max(1, −2 + 1) = 1', tone: 'accent' },
          caption: 'Dropped negative prefix [−2] and restarted cleanly at [1]',
        }),
      },
      {
        title: 'Restart at 4',
        phase: 'PRUNE',
        narrative:
          'Adding −3 drops curr to 1 + (−3) = −2 (negative again!). So when we reach nums[3] = 4, Kadane discards [1, −3] and starts a fresh window at 4.',
        javaFocusLines: [4, 5],
        pseudoFocusLines: [4, 6],
        metrics: [
          { label: 'Running sum (curr)', value: 4, highlight: true },
          { label: 'Best sum', value: 4, highlight: true },
        ],
        scene: buildArrayIsoScene({
          values: [-2, 1, -3, 4, -1, 2, 1],
          dimmed: [0, 1, 2, 4, 5, 6],
          lifted: [3],
          windowRange: { start: 3, end: 3, label: 'fresh start = 4' },
          floatingCallout: { index: 3, text: 'curr < 0 → restart at 4', tone: 'accent' },
          caption: 'Every negative dip triggers a clean O(1) restart',
        }),
      },
      {
        title: 'Survive −1 & peak at 6',
        phase: 'RESULT',
        narrative:
          'From 4, hitting −1 leaves curr = 3 (still positive, so keep it!), then +2 → 5, then +1 → 6! Subarray [4, −1, 2, 1] wins with sum = 6.',
        insight: {
          kind: 'Notice',
          text: 'We kept −1 because the +4 before it kept the running total positive (+3), bridging to +2 and +1.',
        },
        javaFocusLines: [4, 5, 7],
        pseudoFocusLines: [5, 6],
        metrics: [
          { label: 'Winning subarray', value: '[4, −1, 2, 1]' },
          { label: 'Max subarray sum', value: 6, highlight: true },
        ],
        scene: buildArrayIsoScene({
          values: [-2, 1, -3, 4, -1, 2, 1],
          dimmed: [0, 1, 2],
          lifted: [3, 4, 5, 6],
          matched: [3, 4, 5, 6],
          windowRange: { start: 3, end: 6, label: '4 − 1 + 2 + 1 = 6 ✓', tone: 'emerald' },
          floatingCallout: { index: 4.5, text: 'Best = 6 ✓', tone: 'emerald' },
          caption: 'Positive prefix (+3) bridged across −1 to capture +2 and +1',
        }),
      },
    ],
  },

  {
    slug: 'prefix-sum',
    chapterNo: '02',
    chapterTitle: 'Arrays & Sliding Window',
    title: 'Prefix Sums (O(1) Range Queries)',
    tagline: 'Precompute cumulative totals once so any subarray sum is one subtraction.',
    level: 'Beginner',
    timeComplexity: 'O(n) build · O(1) query',
    spaceComplexity: 'O(n)',
    javaLines: [
      'int[] buildPrefix(int[] nums) {',
      '  int[] pref = new int[nums.length + 1]; // pref[0] = 0',
      '  for (int i = 0; i < nums.length; i++)',
      '    pref[i + 1] = pref[i] + nums[i];',
      '  return pref;',
      '}',
      '// Range sum [L..R] inclusive in O(1):',
      'int rangeSum = pref[R + 1] - pref[L];',
    ],
    pseudoLines: [
      'pref[0] ← 0',
      'for i from 0 to n − 1:',
      '  pref[i + 1] ← pref[i] + nums[i]',
      '',
      'sum(L..R) = pref[R + 1] − pref[L]',
    ],
    steps: [
      {
        title: 'Build prefix strip',
        phase: 'SETUP',
        narrative:
          'Given nums = [3, 1, 4, 2, 5], we build a second row pref of length n + 1 starting with pref[0] = 0. Each cell adds one new element to the previous total.',
        insight: {
          kind: 'Key Intuition',
          text: 'Leading zero pref[0] = 0 eliminates every special-case if (L == 0) branch!',
        },
        javaFocusLines: [2, 3, 4],
        pseudoFocusLines: [1, 2, 3],
        metrics: [
          { label: 'Precompute cost', value: '5 additions' },
          { label: 'pref[5] (full sum)', value: 15, highlight: true },
        ],
        scene: buildDualRowIsoScene({
          topRow: { values: [3, 1, 4, 2, 5], rowLabel: 'nums' },
          bottomRow: {
            values: [0, 3, 4, 8, 10, 15],
            rowLabel: 'pref',
            active: [5],
            callouts: { 5: { text: '10 + 5 = 15', tone: 'accent' } },
          },
          links: [{ fromRow: 'top', fromIdx: 4, toRow: 'bottom', toIdx: 5, state: 'active' }],
          caption: 'Top row: original nums · Bottom row: cumulative prefix totals',
        }),
      },
      {
        title: 'Query sum(1..3) in O(1)',
        phase: 'RESULT',
        narrative:
          'Need nums[1] + nums[2] + nums[3] (1 + 4 + 2)? Take pref[4] (sum of 0..3 = 10) and subtract pref[1] (sum of 0..0 = 3): 10 − 3 = 7 in 1 subtraction!',
        insight: {
          kind: 'Cost',
          text: '10,000 range queries take 10,000 subtractions instead of scanning millions of elements.',
        },
        javaFocusLines: [8],
        pseudoFocusLines: [5],
        metrics: [
          { label: 'Query range', value: 'L = 1 .. R = 3' },
          { label: 'pref[4] − pref[1]', value: '10 − 3 = 7', highlight: true },
        ],
        scene: buildDualRowIsoScene({
          topRow: {
            values: [3, 1, 4, 2, 5],
            rowLabel: 'nums',
            matched: [1, 2, 3],
            dimmed: [0, 4],
          },
          bottomRow: {
            values: [0, 3, 4, 8, 10, 15],
            rowLabel: 'pref',
            active: [1],
            matched: [4],
            lifted: [1, 4],
            pointers: { 1: ['−pref[1]'], 4: ['+pref[4]'] },
            callouts: { 4: { text: '10 − 3 = 7 ✓', tone: 'emerald' } },
          },
          caption: 'Subtracting pref[1] slices off index 0, leaving exact sum of [1..3] = 7',
        }),
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════
  // CHAPTER 03 · LINKED LISTS
  // ═══════════════════════════════════════════════════════════════════════
  {
    slug: 'linked-list',
    legacyAliases: ['linked-list'],
    chapterNo: '03',
    chapterTitle: 'Linked Lists',
    title: 'Reversing a Linked List In-Place',
    tagline: 'Save next, flip curr.next backward to prev, then march forward.',
    level: 'Beginner',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
    javaLines: [
      'ListNode reverseList(ListNode head) {',
      '  ListNode prev = null, curr = head;',
      '  while (curr != null) {',
      '    ListNode next = curr.next; // 1. Save bridge forward',
      '    curr.next = prev;          // 2. Flip arrow backward',
      '    prev = curr;               // 3. Advance prev',
      '    curr = next;               // 4. Advance curr',
      '  }',
      '  return prev;',
      '}',
    ],
    pseudoLines: [
      'prev ← null, curr ← head',
      'while curr is not null:',
      '  next ← curr.next',
      '  curr.next ← prev',
      '  prev ← curr, curr ← next',
      'return prev',
    ],
    steps: [
      {
        title: 'Save next bridge',
        phase: 'SETUP',
        narrative:
          'Before flipping 10.next backward to null, we MUST save next = 20. Otherwise, severing 10 → 20 orphans the entire rest of the list in heap memory!',
        insight: {
          kind: 'Key Intuition',
          text: 'Never cut a rope bridge until you clip your carabiner (next) onto the far side.',
        },
        javaFocusLines: [2, 4],
        pseudoFocusLines: [1, 3],
        metrics: [
          { label: 'prev', value: 'null' },
          { label: 'curr / next', value: '10 / 20', highlight: true },
        ],
        scene: buildLinkedListIsoScene({
          showLeftNull: true,
          nodes: [
            { val: 10, tone: 'active', lifted: true, pointers: ['curr'], callout: 'save next = 20' },
            { val: 20, tone: 'visited', pointers: ['next'] },
            { val: 30, tone: 'neutral' },
          ],
          links: [
            { from: 0, to: 1, state: 'active' },
            { from: 1, to: 2, state: 'neutral' },
            { from: 2, to: 'null-right', state: 'dashed' },
          ],
          caption: 'prev starts at null on the left; next holds onto node 20',
        }),
      },
      {
        title: 'Flip 10.next → null',
        phase: 'OPERATION',
        narrative:
          'Now curr.next = prev points node 10 backward to null! Then prev steps onto 10 and curr steps onto saved next (20).',
        javaFocusLines: [5, 6, 7],
        pseudoFocusLines: [4, 5],
        metrics: [
          { label: 'Reversed prefix', value: '10 → null', highlight: true },
          { label: 'Remaining', value: '20 → 30' },
        ],
        scene: buildLinkedListIsoScene({
          showLeftNull: true,
          nodes: [
            { val: 10, tone: 'matched', pointers: ['prev'] },
            { val: 20, tone: 'active', lifted: true, pointers: ['curr'], callout: 'flip 10 ← 20 next' },
            { val: 30, tone: 'visited', pointers: ['next'] },
          ],
          links: [
            { from: 0, to: 'null-left', state: 'chosen', label: 'flipped' },
            { from: 1, to: 2, state: 'active' },
            { from: 2, to: 'null-right', state: 'dashed' },
          ],
          caption: 'Node 10 now points left to null; curr advances to 20',
        }),
      },
      {
        title: 'All arrows reversed',
        phase: 'RESULT',
        narrative:
          'Repeating for 20 and 30 flips every pointer backward: null ← 10 ← 20 ← 30. When curr hits null, prev sits on the new head (30)!',
        insight: {
          kind: 'Cost',
          text: 'Zero new ListNodes allocated — O(n) time, O(1) auxiliary memory.',
        },
        javaFocusLines: [9],
        pseudoFocusLines: [6],
        metrics: [
          { label: 'New head (prev)', value: 30, highlight: true },
          { label: 'Extra nodes allocated', value: 0 },
        ],
        scene: buildLinkedListIsoScene({
          showLeftNull: true,
          showRightNull: false,
          nodes: [
            { val: 10, tone: 'matched' },
            { val: 20, tone: 'matched' },
            { val: 30, tone: 'matched', lifted: true, pointers: ['prev (new head)'], callout: 'return 30 ✓', calloutTone: 'emerald' },
          ],
          links: [
            { from: 0, to: 'null-left', state: 'chosen' },
            { from: 1, to: 0, state: 'chosen' },
            { from: 2, to: 1, state: 'chosen' },
          ],
          caption: 'Entire chain reversed in-place: 30 → 20 → 10 → null',
        }),
      },
    ],
  },

  {
    slug: 'fast-slow',
    chapterNo: '03',
    chapterTitle: 'Linked Lists',
    title: 'Fast & Slow Pointers (Middle & Cycle)',
    tagline: 'When fast runs at 2× speed, slow lands dead-center when fast finishes.',
    level: 'Beginner',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
    javaLines: [
      'ListNode middleNode(ListNode head) {',
      '  ListNode slow = head, fast = head;',
      '  while (fast != null && fast.next != null) {',
      '    slow = slow.next;          // +1 hop',
      '    fast = fast.next.next;     // +2 hops',
      '  }',
      '  return slow;                 // Exact middle!',
      '}',
    ],
    pseudoLines: [
      'slow ← head, fast ← head',
      'while fast ≠ null and fast.next ≠ null:',
      '  slow ← slow.next       (+1)',
      '  fast ← fast.next.next  (+2)',
      'return slow',
    ],
    steps: [
      {
        title: 'Both at starting line',
        phase: 'SETUP',
        narrative:
          'Without knowing the length of [10 → 20 → 30 → 40 → 50], how do we find the middle in ONE pass? Put slow and fast together at head (10).',
        javaFocusLines: [2],
        pseudoFocusLines: [1],
        metrics: [
          { label: 'slow position', value: 'node 0 (10)' },
          { label: 'fast position', value: 'node 0 (10)' },
        ],
        scene: buildLinkedListIsoScene({
          nodes: [
            { val: 10, tone: 'active', lifted: true, pointers: ['slow', 'fast'] },
            { val: 20 },
            { val: 30 },
            { val: 40 },
            { val: 50 },
          ],
          links: [
            { from: 0, to: 1 },
            { from: 1, to: 2 },
            { from: 2, to: 3 },
            { from: 3, to: 4 },
            { from: 4, to: 'null-right', state: 'dashed' },
          ],
          caption: 'Both runners start at head (10)',
        }),
      },
      {
        title: '1× vs 2× stride',
        phase: 'OPERATION',
        narrative:
          'After 1 iteration: slow moves +1 to 20 while fast leaps +2 to 30. Fast always covers twice the distance of slow.',
        javaFocusLines: [3, 4, 5],
        pseudoFocusLines: [2, 3, 4],
        metrics: [
          { label: 'slow (+1)', value: 20, highlight: true },
          { label: 'fast (+2)', value: 30, highlight: true },
        ],
        scene: buildLinkedListIsoScene({
          nodes: [
            { val: 10, tone: 'visited' },
            { val: 20, tone: 'active', lifted: true, pointers: ['slow'] },
            { val: 30, tone: 'active', lifted: true, pointers: ['fast'], callout: '2× distance' },
            { val: 40 },
            { val: 50 },
          ],
          links: [
            { from: 0, to: 1, state: 'active' },
            { from: 1, to: 2, state: 'active' },
            { from: 2, to: 3 },
            { from: 3, to: 4 },
            { from: 4, to: 'null-right', state: 'dashed' },
          ],
          caption: 'slow = 20 (step 1), fast = 30 (step 2)',
        }),
      },
      {
        title: 'Fast hits tail → Slow at middle!',
        phase: 'RESULT',
        narrative:
          'Iteration 2: slow steps to 30 and fast leaps to 50 (where fast.next == null, stopping the loop). Slow is sitting right on the middle node (30)!',
        insight: {
          kind: 'Notice',
          text: 'If the list had a cycle instead of null, fast would lap slow inside the loop—Floyd’s O(1)-space cycle detector!',
        },
        javaFocusLines: [3, 7],
        pseudoFocusLines: [2, 5],
        metrics: [
          { label: 'Middle node (slow)', value: 30, highlight: true },
          { label: 'Passes over list', value: 1 },
        ],
        scene: buildLinkedListIsoScene({
          nodes: [
            { val: 10, tone: 'visited' },
            { val: 20, tone: 'visited' },
            { val: 30, tone: 'matched', lifted: true, pointers: ['slow'], callout: 'Exact middle ✓', calloutTone: 'emerald' },
            { val: 40, tone: 'visited' },
            { val: 50, tone: 'active', pointers: ['fast (end)'] },
          ],
          links: [
            { from: 0, to: 1 },
            { from: 1, to: 2, state: 'chosen' },
            { from: 2, to: 3 },
            { from: 3, to: 4 },
            { from: 4, to: 'null-right', state: 'dashed' },
          ],
          caption: 'When fast reaches 100% of the list, slow is guaranteed to be at 50%',
        }),
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════
  // CHAPTER 04 · STACKS & QUEUES
  // ═══════════════════════════════════════════════════════════════════════
  {
    slug: 'stack-queue',
    legacyAliases: ['stack-queue'],
    chapterNo: '04',
    chapterTitle: 'Stacks & Queues',
    title: 'Stacks (LIFO) vs Queues (FIFO)',
    tagline: 'Same O(1) push and pop—opposite exit doors.',
    level: 'Beginner',
    timeComplexity: 'O(1) per op',
    spaceComplexity: 'O(n)',
    javaLines: [
      'Deque<Integer> stack = new ArrayDeque<>();',
      'stack.push(10); stack.push(20); stack.push(30);',
      'int lifo = stack.pop();   // Returns 30 (Last-In First-Out)',
      '',
      'Queue<Integer> queue = new ArrayDeque<>();',
      'queue.offer(10); queue.offer(20); queue.offer(30);',
      'int fifo = queue.poll();  // Returns 10 (First-In First-Out)',
    ],
    pseudoLines: [
      'Stack (LIFO): push 10, 20, 30 → pop() returns 30 (newest)',
      'Queue (FIFO): offer 10, 20, 30 → poll() returns 10 (oldest)',
    ],
    steps: [
      {
        title: 'Push 10, 20, 30',
        phase: 'SETUP',
        narrative:
          'Imagine arriving items [10, 20, 30] in order. Both a Stack and a Queue store all three in O(1) per insert, using ArrayDeque in Java 21.',
        insight: {
          kind: 'Notice',
          text: 'In Java, always prefer ArrayDeque over legacy java.util.Stack (which synchronizes every call unnecessarily).',
        },
        javaFocusLines: [1, 2, 5, 6],
        pseudoFocusLines: [1, 2],
        metrics: [
          { label: 'Arrival order', value: '10 → 20 → 30' },
          { label: 'Size', value: 3 },
        ],
        scene: buildArrayIsoScene({
          values: [10, 20, 30],
          subLabels: ['oldest', 'middle', 'newest'],
          pointers: { 0: ['front'], 2: ['top / back'] },
          active: [2],
          caption: '10 arrived first (left); 30 arrived most recently (right)',
        }),
      },
      {
        title: 'Stack pop() → 30 (LIFO)',
        phase: 'OPERATION',
        narrative:
          'A Stack removes from the SAME end it pushed onto (Last-In, First-Out). 30 was pushed last, so stack.pop() lifts 30 out first—ideal for undo history, parentheses, and DFS.',
        javaFocusLines: [3],
        pseudoFocusLines: [1],
        metrics: [
          { label: 'Stack pop()', value: '30 (Newest)', highlight: true },
          { label: 'Operation cost', value: 'O(1)' },
        ],
        scene: buildArrayIsoScene({
          values: [10, 20, 30],
          subLabels: ['waits', 'new top', 'POPPED'],
          lifted: [2],
          matched: [2],
          pointers: { 2: ['stack.pop()'] },
          blockCallouts: { 2: { text: 'LIFO → 30 leaves first', tone: 'emerald' } },
          caption: 'Stack pops from the top (newest item 30)',
        }),
      },
      {
        title: 'Queue poll() → 10 (FIFO)',
        phase: 'RESULT',
        narrative:
          'A Queue removes from the OPPOSITE end (First-In, First-Out). 10 waited longest at the front, so queue.poll() serves 10 first—ideal for BFS level-order waves and job schedulers.',
        javaFocusLines: [7],
        pseudoFocusLines: [2],
        metrics: [
          { label: 'Queue poll()', value: '10 (Oldest)', highlight: true },
          { label: 'Operation cost', value: 'O(1)' },
        ],
        scene: buildArrayIsoScene({
          values: [10, 20, 30],
          subLabels: ['POLLED', 'new front', 'back'],
          lifted: [0],
          matched: [0],
          pointers: { 0: ['queue.poll()'], 2: ['back'] },
          blockCallouts: { 0: { text: 'FIFO → 10 leaves first', tone: 'emerald' } },
          caption: 'Queue polls from the front (oldest item 10)',
        }),
      },
    ],
  },

  {
    slug: 'monotonic-stack',
    chapterNo: '04',
    chapterTitle: 'Stacks & Queues',
    title: 'Monotonic Stack (Next Greater Element)',
    tagline: 'Keep stack strictly decreasing—when a taller bar arrives, it resolves every shorter bar.',
    level: 'Intermediate',
    timeComplexity: 'O(n) amortized',
    spaceComplexity: 'O(n)',
    javaLines: [
      'int[] nextGreater(int[] nums) {',
      '  int[] ans = new int[nums.length]; Arrays.fill(ans, -1);',
      '  Deque<Integer> st = new ArrayDeque<>(); // stores indices',
      '  for (int i = 0; i < nums.length; i++) {',
      '    while (!st.isEmpty() && nums[i] > nums[st.peek()])',
      '      ans[st.pop()] = nums[i]; // Taller bar resolves waiting bars!',
      '    st.push(i);',
      '  }',
      '  return ans;',
      '}',
    ],
    pseudoLines: [
      'for each index i in nums:',
      '  while stack not empty and nums[i] > nums[stack.top]:',
      '    idx ← stack.pop()',
      '    ans[idx] ← nums[i]',
      '  stack.push(i)',
    ],
    steps: [
      {
        title: 'Decreasing wait-list',
        phase: 'SETUP',
        narrative:
          'In [6, 4, 2, 7], 4 < 6 and 2 < 4—none of them have seen a taller number to their right yet. They stack up in decreasing order: [6, 4, 2].',
        insight: {
          kind: 'Key Intuition',
          text: 'Think of the stack as a waiting room of unresolved bars sloping downward.',
        },
        javaFocusLines: [4, 7],
        pseudoFocusLines: [1, 5],
        metrics: [
          { label: 'Waiting on stack', value: '[6, 4, 2]', highlight: true },
          { label: 'Resolved answers', value: '[-1, -1, -1, -1]' },
        ],
        scene: buildArrayIsoScene({
          values: [6, 4, 2, 7],
          heights: [42, 30, 18, 50],
          active: [0, 1, 2],
          dimmed: [3],
          windowRange: { start: 0, end: 2, label: 'decreasing stack [6, 4, 2]' },
          floatingCallout: { index: 1, text: '6 > 4 > 2 (all waiting)', tone: 'accent', gz: 54 },
          caption: 'Bars 6, 4, and 2 wait on the monotonic decreasing stack',
        }),
      },
      {
        title: '7 sweeps the stack!',
        phase: 'RESULT',
        narrative:
          'Now nums[3] = 7 arrives! 7 > 2 (pop 2 → ans=7), 7 > 4 (pop 4 → ans=7), AND 7 > 6 (pop 6 → ans=7). One tall bar resolves all three in a burst!',
        insight: {
          kind: 'Cost',
          text: 'Even with a while loop inside a for loop, each index is pushed once and popped at most once → strict O(n) time!',
        },
        javaFocusLines: [5, 6, 7],
        pseudoFocusLines: [2, 3, 4],
        metrics: [
          { label: 'Popped & resolved by 7', value: '2, 4, 6', highlight: true },
          { label: 'Final ans[]', value: '[7, 7, 7, -1]', highlight: true },
        ],
        scene: buildArrayIsoScene({
          values: [6, 4, 2, 7],
          heights: [42, 30, 18, 50],
          matched: [0, 1, 2],
          lifted: [3],
          pointers: { 3: ['nums[3] = 7'] },
          blockCallouts: { 3: { text: 'resolves 2, 4, and 6 → 7!', tone: 'emerald' } },
          caption: 'Each bar is pushed once and popped once → amortized O(n)',
        }),
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════
  // CHAPTER 05 · HASHING
  // ═══════════════════════════════════════════════════════════════════════
  {
    slug: 'hash',
    legacyAliases: ['hash'],
    chapterNo: '05',
    chapterTitle: 'Hashing',
    title: 'Hash Tables & Collision Chaining',
    tagline: 'Turn any key into a bucket index in O(1), and chain keys that land together.',
    level: 'Intermediate',
    timeComplexity: 'O(1) average',
    spaceComplexity: 'O(n)',
    javaLines: [
      'int bucket = Math.floorMod(key.hashCode(), M); // 0 .. M-1',
      'for (Entry e : table[bucket]) {',
      '  if (e.key.equals(key)) { e.val = val; return; }',
      '}',
      'table[bucket].addFirst(new Entry(key, val));   // Chain collision',
    ],
    pseudoLines: [
      'bucket ← hash(key) mod M',
      'search short chain at table[bucket]',
      'if key found: update value',
      'else: append (key, value) to bucket chain',
    ],
    steps: [
      {
        title: 'Direct bucket jump',
        phase: 'OPERATION',
        narrative:
          'With M = 4 buckets, inserting key 14 computes 14 % 4 = 2. Instead of scanning buckets 0, 1, 3, we jump straight to bucket [2] in 1 step.',
        javaFocusLines: [1, 5],
        pseudoFocusLines: [1, 4],
        metrics: [
          { label: 'Key → Bucket', value: '14 % 4 = 2', highlight: true },
          { label: 'Buckets inspected', value: 1 },
        ],
        scene: buildArrayIsoScene({
          values: ['∅', '9', '14', '7'],
          subLabels: ['bucket 0', 'bucket 1', 'bucket 2', 'bucket 3'],
          lifted: [2],
          matched: [2],
          blockCallouts: { 2: { text: '14 mod 4 = 2', tone: 'emerald' } },
          caption: 'Hash function maps key 14 directly to bucket 2',
        }),
      },
      {
        title: 'Collision & chaining',
        phase: 'RESULT',
        narrative:
          'Now insert key 22: 22 % 4 = 2, which already holds 14! Rather than overwriting 14, bucket 2 links [22 → 14] in a short chain. As long as load factor n/M stays ≤ 0.75, chains average ~1 node!',
        insight: {
          kind: 'Notice',
          text: 'Java’s HashMap automatically upgrades a bucket chain into a Red-Black Tree if a single bucket ever exceeds 8 nodes!',
        },
        javaFocusLines: [2, 3, 5],
        pseudoFocusLines: [2, 4],
        metrics: [
          { label: 'Colliding keys', value: '14 & 22 → bucket 2', highlight: true },
          { label: 'Avg lookup time', value: 'O(1)' },
        ],
        scene: buildTreeOrGraphIsoScene({
          nodes: [
            { id: 'b0', gx: 0, gy: 0, label: '∅', subLabel: 'b[0]', tone: 'muted' },
            { id: 'b1', gx: 1.3, gy: 0, label: '9', subLabel: 'b[1]' },
            { id: 'b2', gx: 2.6, gy: 0, label: '14', subLabel: 'b[2]', tone: 'active' },
            { id: 'b3', gx: 3.9, gy: 0, label: '7', subLabel: 'b[3]' },
            {
              id: 'c22',
              gx: 2.6,
              gy: 1.9,
              label: '22',
              subLabel: 'chained',
              tone: 'matched',
              lifted: true,
              callout: '22 mod 4 = 2 (chained)',
              calloutTone: 'emerald',
            },
          ],
          edges: [{ from: 'b2', to: 'c22', state: 'chosen', directed: true }],
          caption: 'Bucket 2 chains 14 → 22 so both keys coexist with O(1) lookup',
        }),
      },
    ],
  },

  {
    slug: 'two-sum-hash',
    chapterNo: '05',
    chapterTitle: 'Hashing',
    title: 'One-Pass HashMap Two Sum',
    tagline: 'Ask the map "Have I already seen target − x?" before storing x.',
    level: 'Beginner',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(n)',
    javaLines: [
      'int[] twoSum(int[] nums, int target) {',
      '  Map<Integer, Integer> seen = new HashMap<>();',
      '  for (int i = 0; i < nums.length; i++) {',
      '    int need = target - nums[i];',
      '    if (seen.containsKey(need))',
      '      return new int[]{seen.get(need), i}; // Instant O(1) hit!',
      '    seen.put(nums[i], i);',
      '  }',
      '  return new int[]{};',
      '}',
    ],
    pseudoLines: [
      'seen ← empty map (value → index)',
      'for i, x in nums:',
      '  need ← target − x',
      '  if need in seen: return (seen[need], i)',
      '  seen[x] ← i',
    ],
    steps: [
      {
        title: 'Remember past items',
        phase: 'OPERATION',
        narrative:
          'In unsorted [11, 2, 15, 7] with target = 9: at i=0 (11, need −2) and i=1 (2, need 7), neither complement is in seen yet—so we record {11→0, 2→1}.',
        javaFocusLines: [4, 5, 7],
        pseudoFocusLines: [3, 4, 5],
        metrics: [
          { label: 'Target', value: 9 },
          { label: 'HashMap seen', value: '{11:0, 2:1, 15:2}', highlight: true },
        ],
        scene: buildArrayIsoScene({
          values: [11, 2, 15, 7],
          visited: [0, 1, 2],
          dimmed: [3],
          pointers: { 2: ['stored 15→2'] },
          floatingCallout: { index: 1, text: 'seen = {11:0, 2:1, 15:2}', tone: 'accent' },
          caption: 'First 3 numbers stored in HashMap in O(1) each',
        }),
      },
      {
        title: 'Complement hit at 7!',
        phase: 'RESULT',
        narrative:
          'At i=3 (nums[3] = 7), we compute need = 9 − 7 = 2. seen.containsKey(2) is TRUE (at index 1)! We immediately return [1, 3] without ever sorting or nested-looping.',
        insight: {
          kind: 'Cost',
          text: 'Trading O(n) HashMap memory bought us O(n) time even on an unsorted array.',
        },
        javaFocusLines: [4, 5, 6],
        pseudoFocusLines: [3, 4],
        metrics: [
          { label: 'Complement (9 − 7)', value: '2 → found at idx 1!', highlight: true },
          { label: 'Returned pair', value: '[1, 3]', highlight: true },
        ],
        scene: buildArrayIsoScene({
          values: [11, 2, 15, 7],
          dimmed: [0, 2],
          lifted: [1, 3],
          matched: [1, 3],
          pointers: { 1: ['seen.get(2)=1'], 3: ['i = 3'] },
          floatingCallout: { index: 2, text: 'need = 9 − 7 = 2 → Hit [1, 3] ✓', tone: 'emerald' },
          caption: 'O(1) HashMap lookup connects nums[3]=7 directly back to nums[1]=2',
        }),
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════
  // CHAPTER 06 · TREES & TRIES
  // ═══════════════════════════════════════════════════════════════════════
  {
    slug: 'bst',
    legacyAliases: ['bst'],
    chapterNo: '06',
    chapterTitle: 'Trees & Tries',
    title: 'Binary Search Trees',
    tagline: 'Binary search built directly into the shape: smaller left, larger right.',
    level: 'Intermediate',
    timeComplexity: 'O(log n) avg',
    spaceComplexity: 'O(h)',
    javaLines: [
      'TreeNode search(TreeNode node, int x) {',
      '  if (node == null) return null;          // Empty spot → miss',
      '  if (x == node.val) return node;         // Exact hit',
      '  if (x < node.val) return search(node.left, x);',
      '  return search(node.right, x);',
      '}',
    ],
    pseudoLines: [
      'search(node, x):',
      '  if node is nothing: return not found',
      '  if x = node.value: return node',
      '  if x < node.value: return search(node.left, x)',
      '  return search(node.right, x)',
    ],
    steps: [
      {
        title: 'The BST invariant',
        phase: 'CONCEPT',
        narrative:
          'At every node in a Binary Search Tree, all keys in its left subtree are smaller and all keys in its right subtree are larger. Root 50 splits [20, 30, 40] left and [60, 70, 80] right.',
        insight: {
          kind: 'Key Intuition',
          text: 'Every single comparison discards an entire half of the tree—you never look back.',
        },
        javaFocusLines: [1],
        pseudoFocusLines: [1],
        metrics: [
          { label: 'Nodes in the tree', value: 7 },
          { label: 'Tree height', value: 3 },
        ],
        scene: buildTreeOrGraphIsoScene({
          nodes: BST_BASE_NODES.map((n) => ({
            ...n,
            tone: n.id === '50' ? 'active' : 'neutral',
            lifted: n.id === '50',
            pointers: n.id === '50' ? ['root'] : undefined,
          })),
          edges: BST_BASE_EDGES,
          caption: 'Balanced 7-node BST rooted at 50',
        }),
      },
      {
        title: 'Search for 45',
        phase: 'COMPARE',
        narrative:
          'Let’s search for 45. Compare at root 50: 45 < 50, so we turn left to 30 (pruning 70, 60, 80 completely!). At 30: 45 > 30, so we turn right to 40.',
        javaFocusLines: [4, 5],
        pseudoFocusLines: [4, 5],
        metrics: [
          { label: 'Nodes in the tree', value: 7 },
          { label: 'Nodes looked at', value: 3, highlight: true },
        ],
        scene: buildTreeOrGraphIsoScene({
          nodes: BST_BASE_NODES.map((n) => ({
            ...n,
            tone:
              n.id === '40'
                ? 'active'
                : n.id === '50' || n.id === '30'
                  ? 'visited'
                  : 'dimmed',
            lifted: n.id === '40',
            callout: n.id === '40' ? '45 > 40 → go right' : undefined,
          })),
          edges: BST_BASE_EDGES.map((e) => ({
            ...e,
            state:
              (e.from === '50' && e.to === '30') || (e.from === '30' && e.to === '40')
                ? 'active'
                : 'skipped',
          })),
          caption: '50 → left to 30 → right to 40 (entire right half [60,70,80] untouched)',
        }),
      },
      {
        title: 'Null Branch (Search Miss)',
        phase: 'OPERATION',
        narrative:
          'Look for 45: left at 50, right at 30, right at 40—and there is no node there. That empty place is the ONLY spot 45 could ever live in, so 45 is not in the tree.',
        insight: {
          kind: 'Notice',
          text: 'We checked only 3 nodes out of 7 and still proved 100% that 45 is absent!',
        },
        javaFocusLines: [2],
        pseudoFocusLines: [2],
        metrics: [
          { label: 'Nodes in the tree', value: 7 },
          { label: 'Nodes looked at', value: 3, highlight: true },
        ],
        scene: buildTreeOrGraphIsoScene({
          nodes: BST_BASE_NODES.map((n) => ({
            ...n,
            tone:
              n.id === '50' || n.id === '30' || n.id === '40'
                ? 'visited'
                : 'dimmed',
          })),
          pads: [
            {
              id: 'miss-pad',
              gx: 2.6,
              gy: 4.9,
              tone: 'accent',
              dashed: true,
              callout: 'null leaf slot',
            },
          ],
          edges: [
            ...BST_BASE_EDGES.map((e) => ({
              ...e,
              state:
                (e.from === '50' && e.to === '30') || (e.from === '30' && e.to === '40')
                  ? ('active' as const)
                  : ('skipped' as const),
            })),
            { from: '40', to: 'miss-pad', state: 'dashed' },
          ],
          caption: '40.right is null — the exact empty pad where 45 would sit',
        }),
      },
      {
        title: 'Insert 45 right there!',
        phase: 'RESULT',
        narrative:
          'And how does BST insertion work? Follow the exact same search path until you land on that empty pad—and place new TreeNode(45) right at 40.right!',
        javaFocusLines: [2, 5],
        pseudoFocusLines: [2, 5],
        metrics: [
          { label: 'Nodes in the tree', value: 8, highlight: true },
          { label: 'Comparisons to insert', value: 3 },
        ],
        scene: buildTreeOrGraphIsoScene({
          nodes: [
            ...BST_BASE_NODES.map((n) => ({
              ...n,
              tone:
                n.id === '50' || n.id === '30' || n.id === '40'
                  ? ('visited' as const)
                  : ('neutral' as const),
            })),
            {
              id: '45',
              gx: 2.6,
              gy: 4.9,
              label: '45',
              tone: 'matched',
              lifted: true,
              callout: 'inserted at 40.right ✓',
              calloutTone: 'emerald',
            },
          ],
          edges: [
            ...BST_BASE_EDGES,
            { from: '40', to: '45', state: 'chosen', directed: true },
          ],
          caption: 'Every BST insert is just a failed search that fills the empty pad',
        }),
      },
    ],
  },

  {
    slug: 'avl',
    legacyAliases: ['avl'],
    chapterNo: '06',
    chapterTitle: 'Trees & Tries',
    title: 'AVL Self-Balancing Rotations',
    tagline: 'When a chain leans past ±1 height difference, one O(1) pointer rotation restores O(log n).',
    level: 'Advanced',
    timeComplexity: 'O(log n) worst-case',
    spaceComplexity: 'O(1) rotation',
    javaLines: [
      'TreeNode rotateRight(TreeNode y) {',
      '  TreeNode x = y.left;',
      '  TreeNode T2 = x.right;',
      '  x.right = y;       // Middle node x rises as new root',
      '  y.left = T2;       // Re-hang T2 subtree safely',
      '  return x;          // Height drops from 3 → 2!',
      '}',
    ],
    pseudoLines: [
      'rotateRight(y):',
      '  x ← y.left, T2 ← x.right',
      '  x.right ← y',
      '  y.left ← T2',
      '  return x (new balanced root)',
    ],
    steps: [
      {
        title: 'Left-heavy imbalance (+2)',
        phase: 'SETUP',
        narrative:
          'Inserting 30, 20, 10 in sorted order creates a crooked left stick! Node 30 has left height 2 and right height 0 → balance factor = +2 (violating AVL’s |bf| ≤ 1 rule).',
        insight: {
          kind: 'Notice',
          text: 'Left unchecked, sorted inserts turn a BST into an O(n) linked list.',
        },
        javaFocusLines: [1, 2],
        pseudoFocusLines: [1, 2],
        metrics: [
          { label: 'Balance factor at 30', value: '+2 (Unbalanced!)', highlight: true },
          { label: 'Tree height', value: 3 },
        ],
        scene: buildTreeOrGraphIsoScene({
          nodes: [
            { id: '30', gx: 3.0, gy: 0.4, label: '30', tone: 'danger', callout: 'bf = +2 (left-heavy)', calloutTone: 'rose' },
            { id: '20', gx: 1.5, gy: 2.0, label: '20', tone: 'active', pointers: ['pivot x'] },
            { id: '10', gx: 0.2, gy: 3.6, label: '10', tone: 'visited' },
          ],
          edges: [
            { from: '30', to: '20', state: 'active' },
            { from: '20', to: '10', state: 'active' },
          ],
          caption: 'Left-Left chain 30 → 20 → 10 has height 3 instead of 2',
        }),
      },
      {
        title: 'Right rotation around 20',
        phase: 'RESULT',
        narrative:
          'Pull middle key 20 upward! 10 stays on 20.left, while 30 drops down onto 20.right. Notice 10 < 20 < 30—the BST order is 100% preserved while height shrinks from 3 → 2!',
        insight: {
          kind: 'Cost',
          text: 'Only 2 pointer rewrites (O(1) time) keep height strictly ≤ 1.44 log₂(n) forever.',
        },
        javaFocusLines: [4, 5, 6],
        pseudoFocusLines: [3, 4, 5],
        metrics: [
          { label: 'Balance factor at 20', value: '0 (Balanced ✓)', highlight: true },
          { label: 'New height', value: '2', highlight: true },
        ],
        scene: buildTreeOrGraphIsoScene({
          nodes: [
            { id: '20', gx: 2.0, gy: 0.5, label: '20', tone: 'matched', lifted: true, callout: 'new root (bf = 0) ✓', calloutTone: 'emerald' },
            { id: '10', gx: 0.6, gy: 2.3, label: '10', tone: 'visited' },
            { id: '30', gx: 3.5, gy: 2.3, label: '30', tone: 'visited' },
          ],
          edges: [
            { from: '20', to: '10', state: 'chosen' },
            { from: '20', to: '30', state: 'chosen' },
          ],
          caption: '20 rises to root with 10 left and 30 right — perfectly balanced!',
        }),
      },
    ],
  },

  {
    slug: 'trie',
    legacyAliases: ['trie'],
    chapterNo: '06',
    chapterTitle: 'Trees & Tries',
    title: 'Trie (Prefix Tree)',
    tagline: 'Share common character prefixes so autocomplete takes O(L) regardless of dictionary size.',
    level: 'Intermediate',
    timeComplexity: 'O(L) word length',
    spaceComplexity: 'O(total chars)',
    javaLines: [
      'void insert(String word) {',
      '  TrieNode cur = root;',
      '  for (char ch : word.toCharArray()) {',
      '    int c = ch - \'a\';',
      '    if (cur.next[c] == null) cur.next[c] = new TrieNode();',
      '    cur = cur.next[c];      // Reuse existing prefix edge!',
      '  }',
      '  cur.isWord = true;        // Mark word ending',
      '}',
    ],
    pseudoLines: [
      'cur ← root',
      'for each character ch in word:',
      '  if cur has no child ch: create child ch',
      '  cur ← cur.child[ch]',
      'mark cur as end-of-word',
    ],
    steps: [
      {
        title: 'Shared prefix "ca-"',
        phase: 'CONCEPT',
        narrative:
          'When storing "cat" and "car", both share the prefix c → a. A Trie stores c and a ONCE, branching only at the 3rd character into t* and r*!',
        javaFocusLines: [3, 5, 6, 8],
        pseudoFocusLines: [2, 3, 4, 5],
        metrics: [
          { label: 'Words stored', value: '"cat", "car", "dog"' },
          { label: 'Shared prefix nodes', value: 'c → a', highlight: true },
        ],
        scene: buildTreeOrGraphIsoScene({
          nodes: [
            { id: 'root', gx: 2.2, gy: 0.2, label: '•', subLabel: 'root' },
            { id: 'c', gx: 1.0, gy: 1.8, label: 'c', tone: 'active' },
            { id: 'a', gx: 1.0, gy: 3.3, label: 'a', tone: 'active', lifted: true, callout: 'shared by cat & car' },
            { id: 't', gx: 0.1, gy: 4.8, label: 't★', tone: 'matched' },
            { id: 'r', gx: 2.0, gy: 4.8, label: 'r★', tone: 'matched' },
            { id: 'd', gx: 3.7, gy: 1.8, label: 'd' },
            { id: 'o', gx: 3.7, gy: 3.3, label: 'o' },
            { id: 'g', gx: 3.7, gy: 4.8, label: 'g★', tone: 'visited' },
          ],
          edges: [
            { from: 'root', to: 'c', state: 'active' },
            { from: 'c', to: 'a', state: 'active' },
            { from: 'a', to: 't', state: 'chosen' },
            { from: 'a', to: 'r', state: 'chosen' },
            { from: 'root', to: 'd' },
            { from: 'd', to: 'o' },
            { from: 'o', to: 'g' },
          ],
          caption: '★ marks complete words (isWord = true)',
        }),
      },
      {
        title: 'startsWith("ca") in 2 hops',
        phase: 'RESULT',
        narrative:
          'Checking startsWith("ca") walks root → c → a (just 2 character hops!) and instantly sees every completion ("cat", "car") underneath—even if the dictionary holds 1,000,000 words!',
        insight: {
          kind: 'Cost',
          text: 'Lookup depends ONLY on prefix length L = 2, never on dictionary count N.',
        },
        javaFocusLines: [6],
        pseudoFocusLines: [4],
        metrics: [
          { label: 'Prefix length (L)', value: 2, highlight: true },
          { label: 'Matches under node a', value: '"cat", "car"', highlight: true },
        ],
        scene: buildTreeOrGraphIsoScene({
          nodes: [
            { id: 'root', gx: 2.2, gy: 0.2, label: '•', tone: 'visited' },
            { id: 'c', gx: 1.0, gy: 1.8, label: 'c', tone: 'visited' },
            { id: 'a', gx: 1.0, gy: 3.3, label: 'a', tone: 'matched', lifted: true, callout: '2 hops → prefix found ✓', calloutTone: 'emerald' },
            { id: 't', gx: 0.1, gy: 4.8, label: 't★', tone: 'matched' },
            { id: 'r', gx: 2.0, gy: 4.8, label: 'r★', tone: 'matched' },
            { id: 'd', gx: 3.7, gy: 1.8, label: 'd', tone: 'dimmed' },
            { id: 'o', gx: 3.7, gy: 3.3, label: 'o', tone: 'dimmed' },
            { id: 'g', gx: 3.7, gy: 4.8, label: 'g★', tone: 'dimmed' },
          ],
          edges: [
            { from: 'root', to: 'c', state: 'chosen' },
            { from: 'c', to: 'a', state: 'chosen' },
            { from: 'a', to: 't', state: 'chosen' },
            { from: 'a', to: 'r', state: 'chosen' },
            { from: 'root', to: 'd', state: 'skipped' },
            { from: 'd', to: 'o', state: 'skipped' },
            { from: 'o', to: 'g', state: 'skipped' },
          ],
          caption: 'Unrelated branches ("dog") are never even touched',
        }),
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════
  // CHAPTER 07 · HEAPS & PRIORITY QUEUES
  // ═══════════════════════════════════════════════════════════════════════
  {
    slug: 'heap',
    legacyAliases: ['heap'],
    chapterNo: '07',
    chapterTitle: 'Heaps & Priority Queues',
    title: 'Binary Min-Heap (Tree Inside an Array)',
    tagline: 'No left/right object pointers needed—parent(i) = (i−1)/2 packs a complete tree flat in RAM.',
    level: 'Intermediate',
    timeComplexity: 'O(1) peek · O(log n) push/pop',
    spaceComplexity: 'O(n)',
    javaLines: [
      'void siftUp(int[] heap, int i) {',
      '  while (i > 0) {',
      '    int parent = (i - 1) / 2;',
      '    if (heap[i] >= heap[parent]) break;',
      '    swap(heap, i, parent);   // Bubble smaller key upward',
      '    i = parent;',
      '  }',
      '}',
    ],
    pseudoLines: [
      'append x at end of array (index i)',
      'while i > 0 and heap[i] < heap[(i − 1) / 2]:',
      '  swap heap[i] with heap[parent]',
      '  i ← parent',
    ],
    steps: [
      {
        title: 'Append 12 at leaf [5]',
        phase: 'SETUP',
        narrative:
          'In a Min-Heap every parent ≤ its children, so heap[0] is always the global minimum. To insert 12 into [15, 22, 18, 30, 40], we first place 12 at the next open array slot index 5 (child of 18 at index 2).',
        insight: {
          kind: 'Key Intuition',
          text: 'Index math replaces pointers: children of i live at 2i+1 and 2i+2; parent of i lives at (i−1)/2.',
        },
        javaFocusLines: [2, 3],
        pseudoFocusLines: [1, 2],
        metrics: [
          { label: 'Inserted at index', value: 'i = 5' },
          { label: 'Parent (5−1)/2 = 2', value: 'heap[2] = 18', highlight: true },
        ],
        scene: buildTreeOrGraphIsoScene({
          nodes: [
            { id: '0', gx: 2.2, gy: 0.2, label: '15', subLabel: '[0]' },
            { id: '1', gx: 0.8, gy: 1.9, label: '22', subLabel: '[1]' },
            { id: '2', gx: 3.6, gy: 1.9, label: '18', subLabel: '[2]', tone: 'active' },
            { id: '3', gx: 0.1, gy: 3.5, label: '30', subLabel: '[3]' },
            { id: '4', gx: 1.5, gy: 3.5, label: '40', subLabel: '[4]' },
            { id: '5', gx: 2.9, gy: 3.5, label: '12', subLabel: '[5]', tone: 'active', lifted: true, callout: '12 < 18 → sift up!' },
          ],
          edges: [
            { from: '0', to: '1' },
            { from: '0', to: '2' },
            { from: '1', to: '3' },
            { from: '1', to: '4' },
            { from: '2', to: '5', state: 'active' },
          ],
          caption: '12 appended at slot [5] violates heap order against parent [2]=18',
        }),
      },
      {
        title: 'Sift up to root [0]!',
        phase: 'RESULT',
        narrative:
          '12 < 18 (swap [5] ↔ [2]), then 12 < 15 (swap [2] ↔ [0])! In just 2 swaps along the tree height (log₂ 6 ≈ 2), 12 becomes the new O(1)-accessible minimum at heap[0].',
        javaFocusLines: [5, 6],
        pseudoFocusLines: [3, 4],
        metrics: [
          { label: 'New minimum heap[0]', value: 12, highlight: true },
          { label: 'Swaps performed', value: '2 (≤ log₂ n)' },
        ],
        scene: buildTreeOrGraphIsoScene({
          nodes: [
            { id: '0', gx: 2.2, gy: 0.2, label: '12', subLabel: '[0]', tone: 'matched', lifted: true, callout: 'new min at [0] ✓', calloutTone: 'emerald' },
            { id: '1', gx: 0.8, gy: 1.9, label: '22', subLabel: '[1]' },
            { id: '2', gx: 3.6, gy: 1.9, label: '15', subLabel: '[2]', tone: 'visited' },
            { id: '3', gx: 0.1, gy: 3.5, label: '30', subLabel: '[3]' },
            { id: '4', gx: 1.5, gy: 3.5, label: '40', subLabel: '[4]' },
            { id: '5', gx: 2.9, gy: 3.5, label: '18', subLabel: '[5]', tone: 'visited' },
          ],
          edges: [
            { from: '0', to: '1' },
            { from: '0', to: '2', state: 'chosen' },
            { from: '1', to: '3' },
            { from: '1', to: '4' },
            { from: '2', to: '5', state: 'chosen' },
          ],
          caption: 'Backing array is now [12, 22, 15, 30, 40, 18] — every parent ≤ its children',
        }),
      },
    ],
  },
];
