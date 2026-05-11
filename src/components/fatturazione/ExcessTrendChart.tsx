import { useMemo } from "react";

interface ExcessTrendChartProps {
  dailyAvgBw: number;
  dailyAvgColor: number;
  includedBw: number;
  includedColor: number;
  daysInPeriod: number;
  daysElapsed: number;
}

export function ExcessTrendChart({
  dailyAvgBw,
  dailyAvgColor,
  includedBw,
  includedColor,
  daysInPeriod,
  daysElapsed,
}: ExcessTrendChartProps) {
  const chartData = useMemo(() => {
    // Generate points for sparkline
    const points: { day: number; actual: number; target: number }[] = [];
    
    const totalIncluded = includedBw + includedColor;
    const dailyIncluded = totalIncluded / Math.max(1, daysInPeriod);
    const dailyActual = dailyAvgBw + dailyAvgColor;
    
    // Generate 10 points for the sparkline
    const numPoints = 10;
    for (let i = 0; i <= numPoints; i++) {
      const day = Math.round((i / numPoints) * daysInPeriod);
      const actualDay = Math.min(day, daysElapsed);
      
      points.push({
        day,
        actual: actualDay <= daysElapsed ? dailyActual * actualDay : dailyActual * daysElapsed + dailyActual * (day - daysElapsed),
        target: dailyIncluded * day,
      });
    }
    
    return points;
  }, [dailyAvgBw, dailyAvgColor, includedBw, includedColor, daysInPeriod, daysElapsed]);

  // Calculate SVG path
  const width = 80;
  const height = 32;
  const padding = 2;
  
  const maxValue = Math.max(
    ...chartData.map(d => Math.max(d.actual, d.target)),
    1
  );
  
  const scaleX = (day: number) => padding + ((day / daysInPeriod) * (width - padding * 2));
  const scaleY = (value: number) => height - padding - ((value / maxValue) * (height - padding * 2));
  
  // Generate path for actual line
  const actualPath = chartData
    .filter((d, i) => i <= Math.ceil((daysElapsed / daysInPeriod) * 10))
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${scaleX(d.day)} ${scaleY(d.actual)}`)
    .join(' ');
  
  // Generate path for predicted line (dashed)
  const predictedStart = Math.ceil((daysElapsed / daysInPeriod) * 10);
  const predictedPath = chartData
    .slice(predictedStart)
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${scaleX(d.day)} ${scaleY(d.actual)}`)
    .join(' ');
  
  // Generate path for target line
  const targetPath = chartData
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${scaleX(d.day)} ${scaleY(d.target)}`)
    .join(' ');

  const isOverTarget = (dailyAvgBw + dailyAvgColor) * daysInPeriod > (includedBw + includedColor);

  return (
    <div className="flex justify-center">
      <svg width={width} height={height} className="overflow-visible">
        {/* Target line (green dashed) */}
        <path
          d={targetPath}
          fill="none"
          stroke="hsl(var(--muted-foreground))"
          strokeWidth="1"
          strokeDasharray="2 2"
          opacity="0.5"
        />
        
        {/* Actual line (solid) */}
        <path
          d={actualPath}
          fill="none"
          stroke={isOverTarget ? "hsl(var(--destructive))" : "hsl(var(--primary))"}
          strokeWidth="2"
          strokeLinecap="round"
        />
        
        {/* Predicted line (dashed continuation) */}
        {predictedPath && (
          <path
            d={predictedPath}
            fill="none"
            stroke={isOverTarget ? "hsl(var(--destructive))" : "hsl(var(--primary))"}
            strokeWidth="2"
            strokeDasharray="3 3"
            strokeLinecap="round"
            opacity="0.6"
          />
        )}
        
        {/* Current position dot */}
        <circle
          cx={scaleX(daysElapsed)}
          cy={scaleY((dailyAvgBw + dailyAvgColor) * daysElapsed)}
          r="3"
          fill={isOverTarget ? "hsl(var(--destructive))" : "hsl(var(--primary))"}
        />
      </svg>
    </div>
  );
}
