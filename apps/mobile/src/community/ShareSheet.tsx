import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { type Win } from '@gymapp/shared';
import { en } from '../copy/en';
import { useTheme } from '../theme';
import { BottomSheet, Button, Chip, Text, TextField, useToast } from '../ui';
import { publishPost, type FeedPost } from './api';
import { HeroBlock } from './PostCard';

const s = en.community.share;

interface Props {
  visible: boolean;
  wins: readonly Win[];
  coach: FeedPost['coach_kind'];
  onClose: () => void;
  onPosted: () => void;
}

/** Pick a win, add a line if you like, see exactly what others will see, then post. */
export function ShareSheet({ visible, wins, coach, onClose, onPosted }: Props) {
  const { spacing } = useTheme();
  const toast = useToast();
  const [picked, setPicked] = useState(0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!visible) return;
    setPicked(0);
    setText('');
    setError(null);
  }, [visible]);
  const win = wins[picked];

  const post = async () => {
    if (!win) return;
    setBusy(true);
    setError(null);
    const r = await publishPost({ kind: win.kind, title: win.title, detail: win.detail, text: text.trim() });
    setBusy(false);
    if (!r.ok) return setError(r.message);
    toast.show(s.posted, 'success');
    onPosted();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={s.title} closeLabel={en.common.close} dialogFrom="medium" tall>
      <View style={{ gap: spacing.md }}>
        {!win ? <Text>{s.none}</Text> : null}
        {win ? (
          <>
            <Text variant="bodyStrong">{s.pick}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {wins.map((w, i) => (
                <Chip key={`${w.kind}-${w.title}`} label={w.title} selected={i === picked} onPress={() => setPicked(i)} />
              ))}
            </View>
            <TextField multiline maxLength={280} value={text} onChangeText={setText} placeholder={s.placeholder} accessibilityLabel={s.textLabel} />
            <Text variant="bodyStrong">{s.preview}</Text>
            <View testID="share-preview" style={{ gap: spacing.sm }}>
              <HeroBlock kind={win.kind} title={win.title} detail={win.detail} coach={coach} />
              {text.trim() ? <Text>{text.trim()}</Text> : null}
            </View>
            <Text variant="small" tone="muted">{en.community.privacy}</Text>
            {error ? <Text tone="danger" accessibilityRole="alert">{error}</Text> : null}
            <Button label={s.post} loading={busy} onPress={() => void post()} />
          </>
        ) : null}
      </View>
    </BottomSheet>
  );
}
