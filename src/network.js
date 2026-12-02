import { FLOODGATE_STATE } from './config.js';

/**
 * Graph topology & route-query helper using object IDs.
 */
export class CanalNetwork {
  constructor(levelDef, solenoids, junctions, pinlocks, floodgates) {
    this.edges = levelDef.edges.map((e) => ({ ...e }));
    this.edgeById = new Map(this.edges.map((e) => [e.id, e]));
    this.outgoingByNode = new Map();

    for (const edge of this.edges) {
      if (!this.outgoingByNode.has(edge.from)) {
        this.outgoingByNode.set(edge.from, []);
      }
      this.outgoingByNode.get(edge.from).push(edge);
    }

    this.solenoidById = new Map(solenoids.map((s) => [s.id, s]));
    this.junctionById = new Map(junctions.map((j) => [j.id, j]));
    this.pinlockById = new Map(pinlocks.map((p) => [p.id, p]));
    this.floodgateByEdgeId = new Map(floodgates.map((fg) => [fg.edgeId, fg]));

    this.nodeById = new Map();
    for (const s of solenoids) this.nodeById.set(s.id, { kind: 'solenoid', entity: s });
    for (const j of junctions) this.nodeById.set(j.id, { kind: 'junction', entity: j });
    for (const p of pinlocks) this.nodeById.set(p.id, { kind: 'pinlock', entity: p });
  }

  getOutgoingEdges(nodeId) {
    return this.outgoingByNode.get(nodeId) || [];
  }

  getFloodgateForEdge(edgeId) {
    return this.floodgateByEdgeId.get(edgeId) || null;
  }

  isEdgePassable(edgeId) {
    const fg = this.floodgateByEdgeId.get(edgeId);
    if (!fg) return true;
    return fg.isPassable();
  }

  /**
   * Computes all currently unblocked routes from a solenoid to any reachable pin-lock.
   * Returns an array of { targetId, totalDelay, edgeIds, nodeIds }.
   */
  computeOpenRoutesFrom(startNodeId) {
    const results = [];
    const dfs = (currId, totalDelay, edgeIds, nodeIds) => {
      const outgoing = this.getOutgoingEdges(currId);
      for (const edge of outgoing) {
        if (edgeIds.includes(edge.id) || nodeIds.includes(edge.to)) continue;
        if (!this.isEdgePassable(edge.id)) continue;

        const nextDelay = totalDelay + edge.delay;
        const nextEdges = [...edgeIds, edge.id];
        const nextNodes = [...nodeIds, edge.to];

        const nodeInfo = this.nodeById.get(edge.to);
        if (nodeInfo && nodeInfo.kind === 'pinlock') {
          results.push({
            targetId: edge.to,
            totalDelay: nextDelay,
            edgeIds: nextEdges,
            nodeIds: nextNodes,
          });
        } else if (nodeInfo && nodeInfo.kind === 'junction') {
          dfs(edge.to, nextDelay, nextEdges, nextNodes);
        }
      }
    };

    dfs(startNodeId, 0, [], [startNodeId]);
    return results;
  }

  /**
   * Checks whether an edge is silted (permanently obstructed).
   */
  isEdgeSilted(edgeId) {
    const fg = this.floodgateByEdgeId.get(edgeId);
    return Boolean(fg && fg.state === FLOODGATE_STATE.SILTED);
  }
}
