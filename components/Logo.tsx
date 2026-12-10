import { LinearGradient } from 'expo-linear-gradient';
import type { ReactElement } from 'react';
import { View, type ViewStyle } from 'react-native';

// QR-ATT mark: a scanner viewfinder around a pixel-art check mark,
// crossed by a glowing scan beam. Built from plain Views (no image needed).
const GRID = 9;
const CHECK = new Set(['1,4', '2,5', '3,6', '4,5', '5,4', '6,3', '7,2']);
// faint QR-like "noise" modules behind the check
const NOISE = new Set([
  '0,0', '1,0', '3,0', '5,0', '7,0', '8,0', '0,2', '2,1', '4,1', '6,1', '8,2', '0,4', '8,4', '0,6', '2,7',
  '4,8', '6,7', '8,6', '1,8', '3,8', '5,8', '7,8', '0,8', '8,8', '2,3', '6,5', '4,3',
]);

export default function Logo({ size = 72 }: { size?: number }) {
  const pad = size * 0.2;
  const inner = size - pad * 2;
  const cell = inner / GRID;
  const gap = cell * 0.14;

  const bracket = (pos: ViewStyle, key: string) => (
    <View
      key={key}
      style={[
        {
          position: 'absolute',
          width: size * 0.26,
          height: size * 0.26,
          borderColor: '#FFFFFF',
          borderRadius: size * 0.07,
        },
        pos,
      ]}
    />
  );
  const bw = Math.max(2, size * 0.055);
  const off = size * 0.1;

  const noise: ReactElement[] = [];
const check: ReactElement[] = [];
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const k = `${x},${y}`;
      const isCheck = CHECK.has(k);
      if (!isCheck && !NOISE.has(k)) continue;
      const g = isCheck ? gap * 0.4 : gap;
      const el = (
        <View
          key={k}
          style={{
            position: 'absolute',
            left: pad + x * cell + g / 2,
            top: pad + y * cell + g / 2,
            width: cell - g,
            height: cell - g,
            borderRadius: cell * 0.24,
            backgroundColor: isCheck ? (x >= 4 ? '#FFFFFF' : '#7DECFF') : 'rgba(255,255,255,0.16)',
            ...(isCheck ? { shadowColor: '#22D3EE', shadowOpacity: 0.9, shadowRadius: cell * 0.4, shadowOffset: { width: 0, height: 0 } } : null),
          }}
        />
      );
      (isCheck ? check : noise).push(el);
    }
  }

  return (
    <LinearGradient
      colors={['#0B1B3A', '#1E3FD6', '#2F5BFF']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ width: size, height: size, borderRadius: size * 0.26, overflow: 'hidden' }}
    >
      {noise}
      {/* viewfinder corners */}
      {bracket({ top: off, left: off, borderTopWidth: bw, borderLeftWidth: bw }, 'tl')}
      {bracket({ top: off, right: off, borderTopWidth: bw, borderRightWidth: bw }, 'tr')}
      {bracket({ bottom: off, left: off, borderBottomWidth: bw, borderLeftWidth: bw }, 'bl')}
      {bracket({ bottom: off, right: off, borderBottomWidth: bw, borderRightWidth: bw }, 'br')}
      {/* glowing scan beam */}
      <View
        style={{
          position: 'absolute',
          left: off,
          right: off,
          top: size * 0.27 - size * 0.05,
          height: size * 0.1,
          borderRadius: size,
          backgroundColor: 'rgba(34,211,238,0.22)',
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: off * 0.8,
          right: off * 0.8,
          top: size * 0.27 - bw * 0.4,
          height: bw * 0.8,
          borderRadius: bw,
          backgroundColor: '#E0FBFF',
        }}
      />
      {check}
    </LinearGradient>
  );
}
