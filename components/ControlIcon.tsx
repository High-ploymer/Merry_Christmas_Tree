import React from 'react';

const shapes = {
  music: <><path d="M9 17V5l11-2v12M9 9l11-2"/><ellipse cx="6" cy="17.5" rx="3" ry="2.5"/><ellipse cx="17" cy="15.5" rx="3" ry="2.5"/></>,
  muted: <><path d="M4 9v6h4l5 4V5L8 9zM17 10l5 5m0-5-5 5"/></>,
  hand: <path d="M7 13V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-7a1.5 1.5 0 0 1 3 0v8-5a1.5 1.5 0 0 1 3 0v8a7.5 7.5 0 0 1-13.5 4L2 13.5C1 11.5 3 10 4.5 11.5L7 14Z"/>,
  guide: <path d="M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14"/>,
  galaxy: <><circle cx="12" cy="12" r="7"/><ellipse cx="12" cy="12" rx="12" ry="3.2" transform="rotate(-32 12 12)"/><path d="M4 2v3M2.5 3.5h3M20 19v3m-1.5-1.5h3"/></>,
  tree: <path d="m12 2 6 8h-3l5 6h-4l3 4H5l3-4H4l5-6H6zM12 20v2"/>,
  wish: <path d="m12 2 3 6.4 7 1-5 5 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5-5 7-1z" fill="currentColor" fillOpacity=".2"/>,
  meteor: <><path d="m11 2 11 11M7 6l5 5m1 2 5 5M2 9l6 6"/><path d="m14 10 1.8 4.6L21 16l-5.2 1.4L14 22l-1.8-4.6L7 16l5.2-1.4z" fill="#183025"/></>,
  fireworks: <>{Array.from({length: 10}, (_, i) => <path key={i} d={i % 2 ? 'M12 5V2' : 'M12 7V4M12 1v.2'} transform={`rotate(${i*36} 12 12)`}/>)}<circle cx="12" cy="12" r="1" fill="currentColor"/></>,
  gift: <><path fill="#ad2925" d="M4 11h16v10H4zM2 7h20v5H2z"/><path d="M12 7C8-2 1 6 9 7h6c8-1 1-9-3 0Zm0 0v14"/></>,
};

export function ControlIcon({name}: {name: keyof typeof shapes}) {
  return (
    <svg className="control-icon" aria-hidden="true" width="22" height="22"
      viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65"
      strokeLinecap="round" strokeLinejoin="round">
      {shapes[name]}
    </svg>
  );
}
