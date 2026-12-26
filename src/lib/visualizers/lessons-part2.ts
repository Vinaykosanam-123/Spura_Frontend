import {
  buildArrayIsoScene,
  buildDualRowIsoScene,
  buildTreeOrGraphIsoScene,
  type VisualLesson,
} from './scene-builders';

export const LESSONS_PART_2: VisualLesson[] = [
  // ═══════════════════════════════════════════════════════════════════════
  // CHAPTER 08 · GRAPHS
  // ═══════════════════════════════════════════════════════════════════════
  {
    slug: 'graph',
    legacyAliases: ['graph'],
    chapterNo: '08',
    chapterTitle: 'Graphs',
    title: 'Graph BFS Wavefront vs DFS',
    tagline: 'A FIFO Queue expands in concentric shortest-hop rings; a Stack plunges deep.',
    level: 'Intermediate',
    timeComplexity: 'O(V + E)',
    spaceComplexity: 'O(V)',
    javaLines: [
      'void bfs(List<List<Integer>> adj, int src) {',
      '  Queue<Integer> q = new ArrayDeque<>();',
      '  boolean[] vis = new boolean[adj.size()];',
      '  q.offer(src); vis[src] = true;',
      '  while (!q.isEmpty()) {',
      '    int u = q.poll();              // Expand oldest frontier node',
      '    for (int v : adj.get(u))',
      '      if (!vis[v]) { vis[v] = true; q.offer(v); }',
      '  }',
      '}',
    ],
    pseudoLines: [
      'queue.offer(start), visited.add(start)',
      'while queue is not empty:',
      '  u ← queue.poll()',
      '  for each neighbor v of u:',
      '    if v not visited:',
      '      visited.add(v), queue.offer(v)',
    ],
    steps: [
      {
        title: 'Ring 0: Seed source A',
        phase: 'SETUP',
        narrative:
          'Starting BFS at town A: mark A visited immediately when enqueuing (not when polling!) so two paths never push A twice.',
        insight: {
          kind: 'Invariant',
          text: 'Marking visited on enqueue guarantees every vertex enters the queue at most once.',
        },
        javaFocusLines: [2, 3, 4],
        pseudoFocusLines: [1],
        metrics: [
          { label: 'FIFO Queue', value: '[A]', highlight: true },
          { label: 'Distance ring', value: '0 hops' },
        ],
        scene: buildTreeOrGraphIsoScene({
          nodes: [
            { id: 'A', gx: 0.4, gy: 1.6, label: 'A', tone: 'active', lifted: true, callout: 'dist = 0 (source)' },
            { id: 'B', gx: 2.2, gy: 0.3, label: 'B' },
            { id: 'C', gx: 2.2, gy: 2.9, label: 'C' },
            { id: 'D', gx: 4.2, gy: 0.3, label: 'D' },
            { id: 'E', gx: 4.2, gy: 2.9, label: 'E' },
          ],
          edges: [
            { from: 'A', to: 'B' },
            { from: 'A', to: 'C' },
            { from: 'B', to: 'D' },
            { from: 'C', to: 'D' },
            { from: 'C', to: 'E' },
          ],
          caption: 'Source A enters FIFO queue at distance 0',
        }),
      },
      {
        title: 'Ring 1: Discover B & C',
        phase: 'OPERATION',
        narrative:
          'Poll A and enqueue all its unvisited neighbors: B and C. Because Queue is FIFO, BOTH 1-hop neighbors (B and C) will be processed before ANY 2-hop neighbor!',
        javaFocusLines: [6, 7, 8],
        pseudoFocusLines: [3, 4, 5, 6],
        metrics: [
          { label: 'FIFO Queue', value: '[B, C]', highlight: true },
          { label: 'Distance ring', value: '1 hop from A' },
        ],
        scene: buildTreeOrGraphIsoScene({
          nodes: [
            { id: 'A', gx: 0.4, gy: 1.6, label: 'A', tone: 'visited' },
            { id: 'B', gx: 2.2, gy: 0.3, label: 'B', tone: 'active', lifted: true, callout: '1 hop' },
            { id: 'C', gx: 2.2, gy: 2.9, label: 'C', tone: 'active', lifted: true, callout: '1 hop' },
            { id: 'D', gx: 4.2, gy: 0.3, label: 'D', tone: 'dimmed' },
            { id: 'E', gx: 4.2, gy: 2.9, label: 'E', tone: 'dimmed' },
          ],
          edges: [
            { from: 'A', to: 'B', state: 'active', directed: true },
            { from: 'A', to: 'C', state: 'active', directed: true },
            { from: 'B', to: 'D', state: 'skipped' },
            { from: 'C', to: 'D', state: 'skipped' },
            { from: 'C', to: 'E', state: 'skipped' },
          ],
          caption: 'Wavefront 1 lights up all 1-hop neighbors simultaneously',
        }),
      },
      {
        title: 'Ring 2: Shortest hops to D & E',
        phase: 'RESULT',
        narrative:
          'Polling B discovers D (2 hops). When C is polled next, D is ALREADY visited (skipping edge C→D) and E is discovered (2 hops). Every node was reached via its guaranteed shortest unweighted path!',
        javaFocusLines: [6, 7, 8],
        pseudoFocusLines: [3, 5, 6],
        metrics: [
          { label: 'Discovery order', value: 'A → B, C → D, E' },
          { label: 'Shortest hops A→E', value: 2, highlight: true },
        ],
        scene: buildTreeOrGraphIsoScene({
          nodes: [
            { id: 'A', gx: 0.4, gy: 1.6, label: 'A', tone: 'visited' },
            { id: 'B', gx: 2.2, gy: 0.3, label: 'B', tone: 'visited' },
            { id: 'C', gx: 2.2, gy: 2.9, label: 'C', tone: 'visited' },
            { id: 'D', gx: 4.2, gy: 0.3, label: 'D', tone: 'matched', lifted: true, callout: '2 hops ✓', calloutTone: 'emerald' },
            { id: 'E', gx: 4.2, gy: 2.9, label: 'E', tone: 'matched', lifted: true, callout: '2 hops ✓', calloutTone: 'emerald' },
          ],
          edges: [
            { from: 'A', to: 'B', state: 'chosen', directed: true },
            { from: 'A', to: 'C', state: 'chosen', directed: true },
            { from: 'B', to: 'D', state: 'chosen', directed: true },
            { from: 'C', to: 'D', state: 'skipped', label: 'already vis' },
            { from: 'C', to: 'E', state: 'chosen', directed: true },
          ],
          caption: 'BFS tree spans all 5 towns with guaranteed minimum hop count',
        }),
      },
    ],
  },

  {
    slug: 'mst',
    chapterNo: '08',
    chapterTitle: 'Graphs',
    title: "Minimum Spanning Trees (Kruskal's)",
    tagline: 'Sort cables cheapest-first; lay every cable that connects two separate components.',
    level: 'Intermediate',
    timeComplexity: 'O(E log E)',
    spaceComplexity: 'O(V)',
    javaLines: [
      'Arrays.sort(edges, Comparator.comparingInt(e -> e.w));',
      'int cost = 0, used = 0;',
      'for (Edge e : edges) {',
      '  if (dsu.union(e.u, e.v)) { // False if already connected (cycle!)',
      '    cost += e.w;',
      '    if (++used == n - 1) break;',
      '  }',
      '}',
    ],
    pseudoLines: [
      'sort edges by weight ascending',
      'for each edge (u, v, weight):',
      '  if u and v are in different components:',
      '    take edge, merge components',
      '  else: skip (would form a cycle)',
    ],
    steps: [
      {
        title: 'Take 2 cheapest cables',
        phase: 'OPERATION',
        narrative:
          'We want to connect 4 towns (A, B, C, D) at minimum total cable cost. Sorting edges gives: A–C (2), B–C (3), A–B (4), C–D (5). First we lay A–C (2) and B–C (3)!',
        javaFocusLines: [1, 4, 5],
        pseudoFocusLines: [1, 3, 4],
        metrics: [
          { label: 'Cables laid', value: 'A–C (2), B–C (3)' },
          { label: 'Cable cost so far', value: 5, highlight: true },
        ],
        scene: buildTreeOrGraphIsoScene({
          nodes: [
            { id: 'A', gx: 0.4, gy: 0.6, label: 'A', tone: 'active' },
            { id: 'B', gx: 2.8, gy: 0.4, label: 'B', tone: 'active' },
            { id: 'C', gx: 1.6, gy: 2.5, label: 'C', tone: 'active', lifted: true },
            { id: 'D', gx: 4.1, gy: 2.5, label: 'D', tone: 'dimmed' },
          ],
          edges: [
            { from: 'A', to: 'C', state: 'chosen', label: '2' },
            { from: 'B', to: 'C', state: 'chosen', label: '3' },
            { from: 'A', to: 'B', state: 'neutral', label: '4' },
            { from: 'C', to: 'D', state: 'neutral', label: '5' },
          ],
          caption: 'A, B, and C are now merged into one connected component',
        }),
      },
      {
        title: 'Skip cycle A–B (4), take C–D (5)',
        phase: 'RESULT',
        narrative:
          'Next cheapest is A–B (cost 4)—but A and B ALREADY reach each other via C! Union-Find detects the cycle and skips A–B. Finally C–D (5) connects town D. 4 towns connected with 3 cables = cost 10!',
        insight: {
          kind: 'Invariant',
          text: 'Connecting V towns without cycles ALWAYS uses exactly V − 1 cables.',
        },
        javaFocusLines: [4, 5, 6],
        pseudoFocusLines: [3, 4, 5],
        metrics: [
          { label: 'Skipped cycle edge', value: 'A–B (4)' },
          { label: 'Minimum total cost', value: '2 + 3 + 5 = 10', highlight: true },
        ],
        scene: buildTreeOrGraphIsoScene({
          nodes: [
            { id: 'A', gx: 0.4, gy: 0.6, label: 'A', tone: 'matched' },
            { id: 'B', gx: 2.8, gy: 0.4, label: 'B', tone: 'matched' },
            { id: 'C', gx: 1.6, gy: 2.5, label: 'C', tone: 'matched' },
            { id: 'D', gx: 4.1, gy: 2.5, label: 'D', tone: 'matched', lifted: true, callout: 'V−1 = 3 cables ✓', calloutTone: 'emerald' },
          ],
          edges: [
            { from: 'A', to: 'C', state: 'chosen', label: '2 ✓' },
            { from: 'B', to: 'C', state: 'chosen', label: '3 ✓' },
            { from: 'A', to: 'B', state: 'skipped', label: '4 (cycle)' },
            { from: 'C', to: 'D', state: 'chosen', label: '5 ✓' },
          ],
          caption: 'Edge A–B (4) greyed out as redundant cycle; MST total = 10',
        }),
      },
    ],
  },

  {
    slug: 'dijkstra',
    chapterNo: '08',
    chapterTitle: 'Graphs',
    title: "Dijkstra's Shortest Paths",
    tagline: 'Pop the closest unsettled town from a Min-Heap and relax its outgoing roads.',
    level: 'Intermediate',
    timeComplexity: 'O((V + E) log V)',
    spaceComplexity: 'O(V)',
    javaLines: [
      'PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(a -> a[0]));',
      'dist[0] = 0; pq.offer(new int[]{0, 0});',
      'while (!pq.isEmpty()) {',
      '  int[] cur = pq.poll(); int d = cur[0], u = cur[1];',
      '  if (d > dist[u]) continue;',
      '  for (Edge e : adj.get(u))',
      '    if (dist[u] + e.w < dist[e.to]) { // Cheaper detour found!',
      '      dist[e.to] = dist[u] + e.w;',
      '      pq.offer(new int[]{dist[e.to], e.to});',
      '    }',
      '}',
    ],
    pseudoLines: [
      'dist[start] ← 0, all others ← ∞',
      'while min-heap not empty:',
      '  (d, u) ← pop smallest distance',
      '  for each road (u → v, weight w):',
      '    if d + w < dist[v]:',
      '      dist[v] ← d + w  (relax edge)',
    ],
    steps: [
      {
        title: 'Direct road A→C costs 9',
        phase: 'SETUP',
        narrative:
          'From A, direct roads reach B (cost 2) and C (cost 9). Is 9 the shortest way to C? Not yet—B is much closer (2), so the Min-Heap pops B next!',
        javaFocusLines: [4, 7, 8],
        pseudoFocusLines: [3, 5, 6],
        metrics: [
          { label: 'dist[B]', value: 2, highlight: true },
          { label: 'dist[C] (tentative)', value: 9 },
        ],
        scene: buildTreeOrGraphIsoScene({
          nodes: [
            { id: 'A', gx: 0.4, gy: 1.5, label: 'A:0', tone: 'visited' },
            { id: 'B', gx: 2.3, gy: 0.3, label: 'B:2', tone: 'active', lifted: true, callout: 'popped min = 2' },
            { id: 'C', gx: 3.9, gy: 2.0, label: 'C:9', tone: 'neutral', callout: 'tentative 9', calloutTone: 'dark' },
          ],
          edges: [
            { from: 'A', to: 'B', state: 'chosen', directed: true, label: '2' },
            { from: 'A', to: 'C', state: 'active', directed: true, label: '9' },
            { from: 'B', to: 'C', state: 'neutral', directed: true, label: '3' },
          ],
          caption: 'Direct road A→C gives 9, while A→B is settled at 2',
        }),
      },
      {
        title: 'Relax via B: 2 + 3 = 5 < 9!',
        phase: 'RESULT',
        narrative:
          'Exploring from B (dist 2) along road B→C (weight 3) discovers a total distance of 2 + 3 = 5! Since 5 < 9, we relax dist[C] down from 9 → 5!',
        insight: {
          kind: 'Invariant',
          text: 'With non-negative road weights, once a town is popped from the Min-Heap, no future detour can ever beat its distance.',
        },
        javaFocusLines: [7, 8, 9],
        pseudoFocusLines: [5, 6],
        metrics: [
          { label: 'Old dist[C]', value: 9 },
          { label: 'Relaxed dist[C]', value: '2 + 3 = 5 ✓', highlight: true },
        ],
        scene: buildTreeOrGraphIsoScene({
          nodes: [
            { id: 'A', gx: 0.4, gy: 1.5, label: 'A:0', tone: 'visited' },
            { id: 'B', gx: 2.3, gy: 0.3, label: 'B:2', tone: 'matched' },
            { id: 'C', gx: 3.9, gy: 2.0, label: 'C:5', tone: 'matched', lifted: true, callout: '2 + 3 = 5 (< 9) ✓', calloutTone: 'emerald' },
          ],
          edges: [
            { from: 'A', to: 'B', state: 'chosen', directed: true, label: '2' },
            { from: 'A', to: 'C', state: 'skipped', directed: true, label: '9 (beaten)' },
            { from: 'B', to: 'C', state: 'chosen', directed: true, label: '3' },
          ],
          caption: 'Detour A → B → C (5) replaces expensive direct road A → C (9)',
        }),
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════
  // CHAPTER 09 · SORTING & SEARCHING
  // ═══════════════════════════════════════════════════════════════════════
  {
    slug: 'binary-search',
    chapterNo: '09',
    chapterTitle: 'Sorting & Searching',
    title: 'Binary Search',
    tagline: 'Test the middle; discard half of the universe on every single question.',
    level: 'Beginner',
    timeComplexity: 'O(log n)',
    spaceComplexity: 'O(1)',
    javaLines: [
      'int binarySearch(int[] nums, int target) {',
      '  int lo = 0, hi = nums.length - 1;',
      '  while (lo <= hi) {',
      '    int mid = lo + (hi - lo) / 2; // Overflow-safe midpoint',
      '    if (nums[mid] == target) return mid;',
      '    if (nums[mid] < target) lo = mid + 1;',
      '    else hi = mid - 1;',
      '  }',
      '  return -1;',
      '}',
    ],
    pseudoLines: [
      'lo ← 0, hi ← n − 1',
      'while lo ≤ hi:',
      '  mid ← lo + (hi − lo) / 2',
      '  if nums[mid] = target: return mid',
      '  if nums[mid] < target: lo ← mid + 1',
      '  else: hi ← mid − 1',
    ],
    steps: [
      {
        title: 'Probe midpoint [3] = 19',
        phase: 'COMPARE',
        narrative:
          'Searching for target = 31 in sorted [4, 9, 14, 19, 25, 31, 42]: lo=0, hi=6 gives mid=3 (value 19). Because 19 < 31, every item left of 19 is ALSO < 31!',
        insight: {
          kind: 'Notice',
          text: 'Always write lo + (hi - lo) / 2 in Java so (lo + hi) never overflows 32-bit Integer.MAX_VALUE.',
        },
        javaFocusLines: [2, 4, 6],
        pseudoFocusLines: [1, 3, 5],
        metrics: [
          { label: 'Target', value: 31 },
          { label: 'Midpoint probe', value: 'nums[3] = 19 (< 31)', highlight: true },
        ],
        scene: buildArrayIsoScene({
          values: [4, 9, 14, 19, 25, 31, 42],
          lifted: [3],
          pointers: { 0: ['lo'], 3: ['mid'], 6: ['hi'] },
          windowRange: { start: 0, end: 6, label: 'range [0..6]' },
          floatingCallout: { index: 3, text: '19 < 31 → discard left half', tone: 'accent' },
          caption: '1 comparison proves indices 0..3 cannot hold 31',
        }),
      },
      {
        title: 'Second probe hits 31!',
        phase: 'RESULT',
        narrative:
          'Setting lo = mid + 1 = 4 shrinks the range to [4..6]. The new midpoint is mid = 4 + (6 − 4)/2 = 5, where nums[5] = 31 — found in 2 probes instead of 6!',
        javaFocusLines: [4, 5],
        pseudoFocusLines: [3, 4],
        metrics: [
          { label: 'Discarded in 1 step', value: '4 of 7 elements' },
          { label: 'Found at index', value: '5 (in 2 probes ✓)', highlight: true },
        ],
        scene: buildArrayIsoScene({
          values: [4, 9, 14, 19, 25, 31, 42],
          dimmed: [0, 1, 2, 3],
          lifted: [5],
          matched: [5],
          pointers: { 4: ['lo'], 5: ['mid ✓'], 6: ['hi'] },
          windowRange: { start: 4, end: 6, label: 'halved [4..6]', tone: 'emerald' },
          floatingCallout: { index: 5, text: 'nums[5] == 31 ✓', tone: 'emerald' },
          caption: 'Left half dimmed out; 2nd probe lands directly on 31',
        }),
      },
    ],
  },

  {
    slug: 'sorting',
    legacyAliases: ['sorting'],
    chapterNo: '09',
    chapterTitle: 'Sorting & Searching',
    title: 'QuickSort Pivot Partitioning',
    tagline: 'Lock one pivot into its final sorted home while splitting smaller left and larger right.',
    level: 'Intermediate',
    timeComplexity: 'O(n log n) avg',
    spaceComplexity: 'O(log n)',
    javaLines: [
      'int partition(int[] a, int lo, int hi) {',
      '  int pivot = a[hi], store = lo;',
      '  for (int j = lo; j < hi; j++) {',
      '    if (a[j] < pivot) swap(a, store++, j);',
      '  }',
      '  swap(a, store, hi); // Pivot lands in permanent sorted spot!',
      '  return store;',
      '}',
    ],
    pseudoLines: [
      'pivot ← a[hi], store ← lo',
      'for j from lo to hi − 1:',
      '  if a[j] < pivot:',
      '    swap a[store] and a[j], store ← store + 1',
      'swap a[store] and a[hi] (pivot locked!)',
    ],
    steps: [
      {
        title: 'Choose pivot = 5',
        phase: 'SETUP',
        narrative:
          'In [8, 3, 7, 2, 5], pick last item 5 as pivot. Pointer store = 0 marks the boundary where items smaller than 5 will be gathered.',
        javaFocusLines: [2, 3, 4],
        pseudoFocusLines: [1, 2, 3],
        metrics: [
          { label: 'Pivot value', value: 5, highlight: true },
          { label: 'Smaller items found', value: '3, 2' },
        ],
        scene: buildArrayIsoScene({
          values: [8, 3, 7, 2, 5],
          heights: [38, 20, 34, 16, 28],
          lifted: [4],
          active: [1, 3],
          pointers: { 0: ['store'], 4: ['pivot = 5'] },
          floatingCallout: { index: 4, text: 'gather < 5 to the left', tone: 'accent', gz: 46 },
          caption: 'Scanning [8, 3, 7, 2] against pivot = 5',
        }),
      },
      {
        title: 'Pivot 5 locked forever!',
        phase: 'RESULT',
        narrative:
          '3 and 2 swap into slots [0..1], and finally pivot 5 swaps into store = 2: [3, 2, 5, 8, 7]. Notice 5 NEVER moves again—recursing independently on [3,2] and [8,7] finishes the sort in O(n log n)!',
        insight: {
          kind: 'Invariant',
          text: 'Everything left of index 2 is < 5; everything right of index 2 is > 5.',
        },
        javaFocusLines: [6, 7],
        pseudoFocusLines: [5],
        metrics: [
          { label: 'Left (< 5) / Right (> 5)', value: '[3, 2] | [8, 7]' },
          { label: 'Locked pivot index', value: 'index 2 (= 5) ✓', highlight: true },
        ],
        scene: buildArrayIsoScene({
          values: [3, 2, 5, 8, 7],
          heights: [20, 16, 28, 38, 34],
          visited: [0, 1],
          lifted: [2],
          matched: [2],
          pointers: { 2: ['locked [2]'] },
          windowRange: { start: 0, end: 1, label: '< 5' },
          blockCallouts: { 2: { text: '5 in final sorted spot ✓', tone: 'emerald' } },
          caption: 'Partition complete: [3, 2] < 5 < [8, 7]',
        }),
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════
  // CHAPTER 10 · GREEDY ALGORITHMS
  // ═══════════════════════════════════════════════════════════════════════
  {
    slug: 'merge-intervals',
    chapterNo: '10',
    chapterTitle: 'Greedy Algorithms',
    title: 'Greedy Interval Merging',
    tagline: 'Sort by start time once—then overlaps only ever happen with the previous interval.',
    level: 'Intermediate',
    timeComplexity: 'O(n log n)',
    spaceComplexity: 'O(n)',
    javaLines: [
      'Arrays.sort(iv, Comparator.comparingInt(a -> a[0]));',
      'List<int[]> res = new ArrayList<>();',
      'for (int[] cur : iv) {',
      '  if (res.isEmpty() || cur[0] > res.getLast()[1])',
      '    res.add(cur);                                     // Disjoint',
      '  else',
      '    res.getLast()[1] = Math.max(res.getLast()[1], cur[1]); // Fuse!',
      '}',
    ],
    pseudoLines: [
      'sort intervals by start time ascending',
      'for each interval [start, end]:',
      '  if start ≤ last.end:',
      '    last.end ← max(last.end, end)  (fuse overlap)',
      '  else: append [start, end]',
    ],
    steps: [
      {
        title: 'Sort by start time',
        phase: 'SETUP',
        narrative:
          'Sorted by start time: [1,3], [2,6], [8,10], [9,12]. Look at [1,3] and [2,6]: because 2 ≤ 3, the second meeting starts before the first ends!',
        javaFocusLines: [1, 4],
        pseudoFocusLines: [1, 3],
        metrics: [
          { label: 'Sorted intervals', value: '4' },
          { label: 'Overlap detected', value: '2 ≤ 3 & 9 ≤ 10', highlight: true },
        ],
        scene: buildArrayIsoScene({
          values: ['1..3', '2..6', '8..10', '9..12'],
          active: [0, 1],
          lifted: [0, 1],
          windowRange: { start: 0, end: 1, label: '2 ≤ 3 (overlap!)' },
          floatingCallout: { index: 0.5, text: 'fuse [1..3] + [2..6]', tone: 'accent' },
          caption: 'Sorting guarantees overlapping intervals sit side-by-side',
        }),
      },
      {
        title: 'Fused into 2 clean blocks',
        phase: 'RESULT',
        narrative:
          '[1,3] and [2,6] fuse into [1, max(3,6)] = [1,6]. Since 8 > 6, [8,10] starts a new block and fuses with [9,12] into [8,12]!',
        javaFocusLines: [5, 7],
        pseudoFocusLines: [4, 5],
        metrics: [
          { label: 'Input intervals', value: 4 },
          { label: 'Merged output', value: '[1..6], [8..12]', highlight: true },
        ],
        scene: buildArrayIsoScene({
          values: ['1..6', '8..12'],
          subLabels: ['fused (1..3 + 2..6)', 'fused (8..10 + 9..12)'],
          lifted: [0, 1],
          matched: [0, 1],
          floatingCallout: { index: 0.5, text: '2 disjoint intervals ✓', tone: 'emerald' },
          caption: '4 overlapping intervals collapsed into 2 clean ranges in one greedy pass',
        }),
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════
  // CHAPTER 11 · BACKTRACKING
  // ═══════════════════════════════════════════════════════════════════════
  {
    slug: 'backtracking',
    chapterNo: '11',
    chapterTitle: 'Backtracking',
    title: 'Backtracking Decision Tree & Pruning',
    tagline: 'Choose → Explore → Un-choose (pop), cutting off dead branches early.',
    level: 'Intermediate',
    timeComplexity: 'O(2ⁿ) pruned',
    spaceComplexity: 'O(n) path',
    javaLines: [
      'void dfs(int[] nums, int idx, int sum, int target, List<Integer> path) {',
      '  if (sum == target) { ans.add(new ArrayList<>(path)); return; }',
      '  if (sum > target || idx == nums.length) return; // PRUNE branch!',
      '  path.add(nums[idx]);                            // 1. Choose',
      '  dfs(nums, idx + 1, sum + nums[idx], target, path); // 2. Explore',
      '  path.removeLast();                              // 3. Backtrack!',
      '  dfs(nums, idx + 1, sum, target, path);',
      '}',
    ],
    pseudoLines: [
      'dfs(idx, sum, path):',
      '  if sum = target: record path, return',
      '  if sum > target: PRUNE entire subtree!',
      '  choose nums[idx] → explore → un-choose (pop)',
      '  skip nums[idx]   → explore',
    ],
    steps: [
      {
        title: 'Prune overshoot > target',
        phase: 'PRUNE',
        narrative:
          'Finding subsets of [2, 3, 5] summing to target = 5: choosing [2, 3] hits 5 ✓! If another branch tries [2, 5] = 7 > 5, line 3 immediately prunes that entire subtree without exploring deeper.',
        insight: {
          kind: 'Invariant',
          text: 'path.removeLast() undoes our choice so one single List<Integer> explores the whole tree!',
        },
        javaFocusLines: [2, 3, 4, 6],
        pseudoFocusLines: [2, 3, 4],
        metrics: [
          { label: 'Valid subsets (= 5)', value: '[2, 3] & [5]', highlight: true },
          { label: 'Pruned overshoot', value: '[2, 5] = 7 (> 5)' },
        ],
        scene: buildTreeOrGraphIsoScene({
          nodes: [
            { id: 'r', gx: 2.2, gy: 0.2, label: '[]', subLabel: 'sum=0' },
            { id: '2', gx: 0.9, gy: 1.9, label: '[2]', tone: 'visited' },
            { id: 'skip2', gx: 3.6, gy: 1.9, label: '[]', tone: 'visited' },
            { id: '23', gx: 0.1, gy: 3.6, label: '[2,3]', tone: 'matched', lifted: true, callout: 'sum = 5 ✓', calloutTone: 'emerald' },
            { id: '25', gx: 1.8, gy: 3.6, label: '[2,5]', tone: 'dimmed', callout: '7 > 5 pruned', calloutTone: 'rose' },
            { id: '5', gx: 3.6, gy: 3.6, label: '[5]', tone: 'matched', lifted: true, callout: 'sum = 5 ✓', calloutTone: 'emerald' },
          ],
          edges: [
            { from: 'r', to: '2', state: 'chosen', label: '+2' },
            { from: 'r', to: 'skip2', state: 'active', label: 'skip' },
            { from: '2', to: '23', state: 'chosen', label: '+3' },
            { from: '2', to: '25', state: 'skipped', label: '+5' },
            { from: 'skip2', to: '5', state: 'chosen', label: '+5' },
          ],
          caption: 'Matches [2,3] and [5] lift in green while overshoot [2,5] is pruned',
        }),
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════
  // CHAPTER 12 · DYNAMIC PROGRAMMING
  // ═══════════════════════════════════════════════════════════════════════
  {
    slug: 'dp',
    legacyAliases: ['dp'],
    chapterNo: '12',
    chapterTitle: 'Dynamic Programming',
    title: '1D Dynamic Programming (Climbing Stairs)',
    tagline: 'Solve each overlapping subproblem once, cache it on the floor, and build forward.',
    level: 'Intermediate',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(n) → O(1)',
    javaLines: [
      'int climbStairs(int n) {',
      '  int[] dp = new int[n + 1];',
      '  dp[0] = 1; dp[1] = 1;               // Base cases',
      '  for (int i = 2; i <= n; i++) {',
      '    dp[i] = dp[i - 1] + dp[i - 2];    // Read 2 cached blocks!',
      '  }',
      '  return dp[n];',
      '}',
    ],
    pseudoLines: [
      'dp[0] ← 1, dp[1] ← 1',
      'for step i from 2 to n:',
      '  dp[i] ← dp[i − 1] + dp[i − 2]',
      'return dp[n]',
    ],
    steps: [
      {
        title: 'Seed base cases dp[0..1]',
        phase: 'SETUP',
        narrative:
          'To reach stair i taking 1-step or 2-step jumps, your final jump MUST come from stair i−1 or stair i−2. Naive recursion recomputes subtrees exponentially (O(2ⁿ)); DP fills a table left-to-right.',
        javaFocusLines: [2, 3],
        pseudoFocusLines: [1],
        metrics: [
          { label: 'dp[0] & dp[1]', value: '1, 1', highlight: true },
          { label: 'Target stair n', value: 5 },
        ],
        scene: buildArrayIsoScene({
          values: [1, 1, '?', '?', '?', '?'],
          subLabels: ['dp[0]', 'dp[1]', 'dp[2]', 'dp[3]', 'dp[4]', 'dp[5]'],
          lifted: [0, 1],
          dimmed: [2, 3, 4, 5],
          floatingCallout: { index: 0.5, text: 'base cases = 1, 1', tone: 'accent' },
          caption: 'Base stairs 0 and 1 seeded; stairs 2..5 ready to fill',
        }),
      },
      {
        title: 'Combine dp[3] + dp[2] → dp[4]',
        phase: 'OPERATION',
        narrative:
          'dp[2] = 1+1 = 2, dp[3] = 2+1 = 3. Now at stair 4, we simply add the two already-cached blocks behind it: dp[3] (3) + dp[2] (2) = 5 — zero recursion!',
        insight: {
          kind: 'Key Intuition',
          text: 'Notice we only ever read the last 2 blocks—which means 2 int variables can even replace the whole array for O(1) space!',
        },
        javaFocusLines: [4, 5],
        pseudoFocusLines: [2, 3],
        metrics: [
          { label: 'Inputs read', value: 'dp[2]=2, dp[3]=3' },
          { label: 'Computed dp[4]', value: '3 + 2 = 5', highlight: true },
        ],
        scene: buildArrayIsoScene({
          values: [1, 1, 2, 3, 5, '?'],
          subLabels: ['dp[0]', 'dp[1]', 'dp[2]', 'dp[3]', 'dp[4]', 'dp[5]'],
          visited: [0, 1],
          active: [2, 3],
          lifted: [2, 3, 4],
          matched: [4],
          dimmed: [5],
          windowRange: { start: 2, end: 4, label: '2 + 3 → 5' },
          floatingCallout: { index: 3.5, text: 'dp[4] = 3 + 2 = 5', tone: 'emerald' },
          caption: 'dp[2] and dp[3] feed directly into dp[4]',
        }),
      },
      {
        title: 'dp[5] = 8 distinct ways',
        phase: 'RESULT',
        narrative:
          'Finally dp[5] = dp[4] (5) + dp[3] (3) = 8 ways! What took 15 recursive calls for n=5 (and billions for n=45) finishes in 4 simple additions.',
        javaFocusLines: [5, 7],
        pseudoFocusLines: [3, 4],
        metrics: [
          { label: 'Ways to climb 5 stairs', value: 8, highlight: true },
          { label: 'Additions performed', value: 4 },
        ],
        scene: buildArrayIsoScene({
          values: [1, 1, 2, 3, 5, 8],
          subLabels: ['dp[0]', 'dp[1]', 'dp[2]', 'dp[3]', 'dp[4]', 'dp[5]'],
          visited: [0, 1, 2],
          active: [3, 4],
          lifted: [5],
          matched: [5],
          blockCallouts: { 5: { text: '5 + 3 = 8 ✓', tone: 'emerald' } },
          caption: 'Complete bottom-up memo table filled in O(n) time',
        }),
      },
    ],
  },

  {
    slug: 'knapsack-2d',
    chapterNo: '12',
    chapterTitle: 'Dynamic Programming',
    title: '2D DP Grid (0/1 Knapsack)',
    tagline: 'Each cell chooses the better of skipping item i (row above) or taking it (shifted column above).',
    level: 'Advanced',
    timeComplexity: 'O(n · W)',
    spaceComplexity: 'O(n · W) → O(W)',
    javaLines: [
      'for (int i = 1; i <= n; i++) {',
      '  for (int w = 0; w <= W; w++) {',
      '    int skip = dp[i - 1][w];',
      '    int take = (w >= wt[i]) ? val[i] + dp[i - 1][w - wt[i]] : 0;',
      '    dp[i][w] = Math.max(skip, take);',
      '  }',
      '}',
    ],
    pseudoLines: [
      'for item i and capacity w:',
      '  skip ← dp[i − 1][w]',
      '  take ← val[i] + dp[i − 1][w − wt[i]]',
      '  dp[i][w] ← max(skip, take)',
    ],
    steps: [
      {
        title: 'Skip vs Take transition',
        phase: 'RESULT',
        narrative:
          'Previous row (after item 1: wt=2, val=3) is [0, 0, 3, 3, 3]. Now consider item 2 (wt=3, val=4) at capacity w=5: Skip = dp[1][5−0] (3) vs Take = 4 + dp[1][4−2] (4 + 3 = 7). max(3, 7) = 7!',
        insight: {
          kind: 'Key Intuition',
          text: 'Every cell in row i looks ONLY at two cells in row i−1: straight up (skip) and up-left by wt[i] (take).',
        },
        javaFocusLines: [3, 4, 5],
        pseudoFocusLines: [2, 3, 4],
        metrics: [
          { label: 'Skip vs Take at w=4', value: '3 vs (4 + 3 = 7)' },
          { label: 'Optimal value', value: 7, highlight: true },
        ],
        scene: buildDualRowIsoScene({
          topRow: {
            values: [0, 0, 3, 3, 3],
            rowLabel: 'prev',
            active: [1, 4],
            pointers: { 1: ['w−wt'], 4: ['skip'] },
          },
          bottomRow: {
            values: [0, 0, 3, 4, 7],
            rowLabel: 'curr',
            matched: [4],
            lifted: [4],
            callouts: { 4: { text: 'max(3, 4+3) = 7 ✓', tone: 'emerald' } },
          },
          links: [
            { fromRow: 'top', fromIdx: 1, toRow: 'bottom', toIdx: 4, state: 'chosen', label: '+4' },
            { fromRow: 'top', fromIdx: 4, toRow: 'bottom', toIdx: 4, state: 'active', label: 'skip' },
          ],
          caption: '2D DP row transition: up-left (+val) beats straight-up (skip)',
        }),
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════
  // CHAPTER 13 · BIT MANIPULATION
  // ═══════════════════════════════════════════════════════════════════════
  {
    slug: 'bit-xor',
    chapterNo: '13',
    chapterTitle: 'Bit Manipulation',
    title: 'XOR Pair Cancellation (Single Number)',
    tagline: 'x ^ x = 0 and x ^ 0 = x — every duplicate pair vaporizes in O(1) memory.',
    level: 'Beginner',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
    javaLines: [
      'int singleNumber(int[] nums) {',
      '  int acc = 0;',
      '  for (int x : nums) {',
      '    acc ^= x; // Duplicate pairs cancel to 0 regardless of order!',
      '  }',
      '  return acc;',
      '}',
    ],
    pseudoLines: [
      'acc ← 0',
      'for each x in nums:',
      '  acc ← acc XOR x',
      'return acc  (all pairs cancelled to 0)',
    ],
    steps: [
      {
        title: 'Pairs cancel to 0',
        phase: 'RESULT',
        narrative:
          'In [4, 1, 2, 1, 2], XOR is both commutative and associative: (1 ^ 1) ^ (2 ^ 2) ^ 4 = 0 ^ 0 ^ 4 = 4! No HashSet needed—a single 32-bit integer finds the unique element.',
        insight: {
          kind: 'Invariant',
          text: 'Order never matters in XOR: every second occurrence flips the exact same bits back to 0.',
        },
        javaFocusLines: [2, 4, 6],
        pseudoFocusLines: [1, 3, 4],
        metrics: [
          { label: 'Cancelled pairs', value: '(1 ^ 1) = 0, (2 ^ 2) = 0' },
          { label: 'Survivor (acc)', value: '4 ✓', highlight: true },
        ],
        scene: buildArrayIsoScene({
          values: [4, 1, 2, 1, 2],
          lifted: [0],
          matched: [0],
          dimmed: [1, 2, 3, 4],
          pointers: { 0: ['survivor'], 1: ['1^1=0'], 2: ['2^2=0'] },
          blockCallouts: { 0: { text: '0 ^ 4 = 4 ✓', tone: 'emerald' } },
          caption: 'Both duplicate pairs cancel cleanly to 0, leaving 4 standing',
        }),
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════
  // CHAPTER 14 · HARD PLACEMENT PATTERNS
  // ═══════════════════════════════════════════════════════════════════════
  {
    slug: 'trapping-rain-water',
    chapterNo: '14',
    chapterTitle: 'Hard Patterns',
    title: 'Trapping Rain Water (Two-Pointer Walls)',
    tagline: 'Water above bar i is bounded by the SHORTER of the tallest walls on its left and right.',
    level: 'Advanced',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
    javaLines: [
      'int trap(int[] h) {',
      '  int l = 0, r = h.length - 1, lMax = 0, rMax = 0, water = 0;',
      '  while (l < r) {',
      '    if (h[l] <= h[r]) {',
      '      lMax = Math.max(lMax, h[l]);',
      '      water += lMax - h[l++];     // Bottlenecked by lMax!',
      '    } else {',
      '      rMax = Math.max(rMax, h[r]);',
      '      water += rMax - h[r--];     // Bottlenecked by rMax!',
      '    }',
      '  }',
      '  return water;',
      '}',
    ],
    pseudoLines: [
      'while l < r:',
      '  if h[l] ≤ h[r]:',
      '    lMax ← max(lMax, h[l])',
      '    water += lMax − h[l], l ← l + 1',
      '  else:',
      '    rMax ← max(rMax, h[r])',
      '    water += rMax − h[r], r ← r − 1',
    ],
    steps: [
      {
        title: 'Terrain elevation bars',
        phase: 'SETUP',
        narrative:
          'Look at elevation bars [3, 1, 2, 0, 4]. Why can we compute trapped water from both ends without precomputing two O(n) prefix/suffix arrays? Because h[0]=3 < h[4]=4 already proves the right side has a wall ≥ 3!',
        insight: {
          kind: 'Key Intuition',
          text: 'Water spills over the LOWER wall—so whenever lMax < rMax, the exact water level at l is simply lMax!',
        },
        javaFocusLines: [2, 4],
        pseudoFocusLines: [1, 2],
        metrics: [
          { label: 'Left wall / Right wall', value: '3 vs 4' },
          { label: 'Water trapped', value: 0 },
        ],
        scene: buildArrayIsoScene({
          values: [3, 1, 2, 0, 4],
          heights: [36, 12, 24, 4, 48],
          active: [0, 4],
          pointers: { 0: ['l (3)'], 4: ['r (4)'] },
          caption: 'Outer walls 3 (left) and 4 (right) form a basin of depth 3',
        }),
      },
      {
        title: 'Fill basin to height 3 → 6 units!',
        phase: 'RESULT',
        narrative:
          'Advancing l across [1, 2, 0] with lMax = 3 traps (3−1)=2 at index 1, (3−2)=1 at index 2, and (3−0)=3 at index 3! Total water = 2 + 1 + 3 = 6 units in O(n) time and O(1) space!',
        javaFocusLines: [5, 6, 12],
        pseudoFocusLines: [3, 4],
        metrics: [
          { label: 'Water per column', value: '0 + 2 + 1 + 3 + 0' },
          { label: 'Total trapped water', value: '6 units ✓', highlight: true },
        ],
        scene: buildArrayIsoScene({
          values: [3, 1, 2, 0, 4],
          heights: [36, 12, 24, 4, 48],
          waterHeights: [0, 24, 12, 36, 0],
          matched: [0, 4],
          floatingCallout: { index: 2, text: '2 + 1 + 3 = 6 water units ✓', tone: 'emerald', gz: 56 },
          caption: 'Translucent water blocks fill every valley up to min(lMax, rMax) = 3',
        }),
      },
    ],
  },
];
