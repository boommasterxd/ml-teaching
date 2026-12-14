import { ImageResponse } from 'next/og';
const eyebrowStyle = { fontSize: 34, color: '#ff7786', marginBottom: 32 } as const;
const containerStyle = {
  display: 'flex',
  width: '100%',
  height: '100%',
  flexDirection: 'column',
  justifyContent: 'center',
  padding: 90,
  background: '#151417',
  color: '#f4eee8',
} as const;

const titleStyle = { fontSize: 100, fontWeight: 700 };
const subtitleStyle = { fontSize: 38, marginTop: 32 };
export const alt = 'ML Teaching – KI verstehen und ausprobieren';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    <div style={containerStyle}>
      <div style={eyebrowStyle}>Entdecke maschinelles Lernen</div>
      <div style={titleStyle}>ML Teaching</div>
      <div style={subtitleStyle}>KI verstehen und ausprobieren. Direkt im Browser.</div>
    </div>,
    size,
  );
}
