import { useEffect, useState } from 'react';

import { Emotion } from '../types/robot';

export function useBlinking(emotion: Emotion) {
  const [blink, setBlink] = useState(false);

  useEffect(() => {
    if (emotion === 'joyful') {
      setBlink(false);
      return undefined;
    }

    let timeoutId: ReturnType<typeof setTimeout>;

    function schedule() {
      timeoutId = setTimeout(() => {
        setBlink(true);
        setTimeout(() => setBlink(false), 120);
        schedule();
      }, 2000 + Math.random() * 4000);
    }

    schedule();
    return () => clearTimeout(timeoutId);
  }, [emotion]);

  return blink;
}
