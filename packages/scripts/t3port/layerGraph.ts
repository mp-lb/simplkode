/**
 * Orders a dependency graph leaves-first. Files in an import cycle share a
 * layer (strongly connected components, via Tarjan's algorithm); every other
 * file sits one layer above its highest dependency.
 */
export const layerGraph = (dependencies: Map<string, string[]>) => {
  const index = new Map<string, number>();
  const low = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const component = new Map<string, number>();
  const components: string[][] = [];
  let counter = 0;

  // Iterative Tarjan, so deep graphs don't overflow the call stack.
  for (const root of dependencies.keys()) {
    if (index.has(root)) continue;

    const work: [string, number][] = [[root, 0]];

    while (work.length > 0) {
      const frame = work[work.length - 1] as [string, number];
      const [node, next] = frame;

      if (next === 0) {
        index.set(node, counter);
        low.set(node, counter);
        counter++;
        stack.push(node);
        onStack.add(node);
      }

      const children = dependencies.get(node) ?? [];

      if (next < children.length) {
        frame[1]++;
        const child = children[next] as string;

        if (!index.has(child)) work.push([child, 0]);
        else if (onStack.has(child))
          low.set(node, Math.min(low.get(node)!, index.get(child)!));
        continue;
      }

      work.pop();
      const parent = work[work.length - 1];

      if (parent)
        low.set(parent[0], Math.min(low.get(parent[0])!, low.get(node)!));

      if (low.get(node) === index.get(node)) {
        const members: string[] = [];
        let member: string;

        do {
          member = stack.pop() as string;
          onStack.delete(member);
          component.set(member, components.length);
          members.push(member);
        } while (member !== node);

        components.push(members);
      }
    }
  }

  // Tarjan emits components in reverse topological order: dependencies first.
  const componentLayer: number[] = [];

  components.forEach((members, id) => {
    let layer = 0;

    for (const member of members)
      for (const dependency of dependencies.get(member) ?? []) {
        const dependencyComponent = component.get(dependency)!;

        if (dependencyComponent !== id)
          layer = Math.max(layer, componentLayer[dependencyComponent]! + 1);
      }

    componentLayer[id] = layer;
  });

  const layers: string[][] = [];

  for (const [file, id] of component) {
    const layer = componentLayer[id]!;

    (layers[layer] ??= []).push(file);
  }

  return layers.map((files) => files.sort());
};
