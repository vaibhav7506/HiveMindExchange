export const metrics = {
  requestCount: 0,
  errorCount: 0,
  latencySum: 0,
  latencyCount: 0,
};

export class MonitoringController {
  public static getMetrics() {
    const avgLatency = metrics.latencyCount > 0
      ? Math.round((metrics.latencySum / metrics.latencyCount) * 100) / 100
      : 0;

    return {
      requestCount: metrics.requestCount,
      errorCount: metrics.errorCount,
      errorRatePercent: metrics.requestCount > 0
        ? Math.round((metrics.errorCount / metrics.requestCount) * 10000) / 100
        : 0,
      averageLatencyMs: avgLatency
    };
  }
}
