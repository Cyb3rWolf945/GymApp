import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { en } from '../copy/en';
import { DEPTH, solidShadow, useTheme } from '../theme';
import { BottomSheet } from '../ui/BottomSheet';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { Mascot } from '../ui/Mascot';
import { Text } from '../ui/Text';
import { TextField } from '../ui/TextField';
import {
  SHARE_DETAIL_MAX,
  SHARE_LINE_MAX,
  SHARE_TITLE_MAX,
  heroTokensForKind,
  validateShare,
  type PostKind,
  type ShareWin,
} from './logic';
import type { MascotKind } from '@gymapp/shared';

interface Props {
  visible: boolean;
  initialWin: ShareWin | null;
  coachKind: MascotKind;
  busy: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (input: { kind: PostKind; title: string; detail: string; text: string }) => void;
}

const KINDS: readonly PostKind[] = ['record', 'first', 'comeback', 'milestone'];

export function ShareWinSheet({ visible, initialWin, coachKind, busy, error, onClose, onSubmit }: Props) {
  const { colors, radius, spacing } = useTheme();
  const [kind, setKind] = useState<PostKind>('record');
  const [title, setTitle] = useState('');
  const [detail, setDetail] = useState('');
  const [note, setNote] = useState('');
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (visible) {
      setKind(initialWin?.kind ?? 'record');
      setTitle(initialWin?.title ?? '');
      setDetail(initialWin?.detail ?? '');
      setNote('');
      setLocalError('');
    }
  }, [visible, initialWin]);

  const hero = heroTokensForKind(kind);
  const bgColor = colors[hero.bg as keyof typeof colors] as string;
  const textColor = colors[hero.text as keyof typeof colors] as string;
  const kickerColor = colors[hero.kicker as keyof typeof colors] as string;

  const submit = () => {
    const invalid = validateShare(title, detail, note);
    if (invalid === 'title') {
      setLocalError(en.community.shareSheet.missingTitle);
      return;
    }
    setLocalError('');
    onSubmit({ kind, title: title.trim(), detail: detail.trim(), text: note.trim() });
  };

  const shownError = localError || error;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={en.community.shareSheet.title}
      closeLabel={en.common.close}
      footer={
        <Button label={en.community.shareSheet.postCta} variant="primary" loading={busy} onPress={submit} />
      }
    >
      <Text variant="small" tone="muted">{en.community.shareSheet.kindLabel}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {KINDS.map((k) => {
          const active = k === kind;
          return (
            <Pressable
              key={k}
              onPress={() => setKind(k)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={{
                paddingHorizontal: spacing.md,
                minHeight: 40,
                borderRadius: radius.sm,
                justifyContent: 'center',
                backgroundColor: active ? colors.violetDeep : colors.violetTint,
              }}
            >
              <Text variant="small" style={{ color: active ? colors.onViolet : colors.violetText }}>
                {en.community.kinds[k]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text variant="small" tone="muted">{en.community.shareSheet.winLabel}</Text>
      <TextField
        value={title}
        onChangeText={setTitle}
        placeholder={en.community.shareSheet.winPlaceholder}
        accessibilityLabel={en.community.shareSheet.winLabel}
        maxLength={SHARE_TITLE_MAX}
      />

      <Text variant="small" tone="muted">{en.community.shareSheet.detailLabel}</Text>
      <TextField
        value={detail}
        onChangeText={setDetail}
        placeholder={en.community.shareSheet.detailPlaceholder}
        accessibilityLabel={en.community.shareSheet.detailLabel}
        maxLength={SHARE_DETAIL_MAX}
      />

      <Text variant="small" tone="muted">{en.community.shareSheet.noteLabel}</Text>
      <TextField
        value={note}
        onChangeText={(v) => setNote(v.slice(0, SHARE_LINE_MAX))}
        placeholder={en.community.shareSheet.notePlaceholder}
        accessibilityLabel={en.community.shareSheet.noteLabel}
        maxLength={SHARE_LINE_MAX}
        multiline
        style={{ minHeight: 76, textAlignVertical: 'top' }}
      />
      <Text variant="caption" tone="muted" style={{ textAlign: 'right' }}>
        {en.community.shareSheet.noteCount(note.length, SHARE_LINE_MAX)}
      </Text>

      <View style={{ gap: spacing.xs }}>
        <Text variant="caption" tone="muted">{en.community.shareSheet.previewLabel}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.lg, backgroundColor: bgColor }}>
          <Mascot kind={coachKind} mood="cheer" size={56} decorative />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="caption" style={{ color: kickerColor, textTransform: 'uppercase', letterSpacing: 0.5 }}>
              {en.community.kinds[kind]}
            </Text>
            <Text variant="heading" style={{ color: textColor }}>
              {title.trim() || en.community.shareSheet.previewFallback}
            </Text>
            {detail.trim() ? <Text variant="small" style={{ color: textColor, opacity: 0.85 }}>{detail.trim()}</Text> : null}
            {note.trim() ? <Text variant="small" style={{ color: textColor }}>{note.trim()}</Text> : null}
          </View>
        </View>
      </View>

      {shownError ? (
        <View accessibilityRole="alert" style={[ { padding: spacing.sm, borderRadius: radius.sm, backgroundColor: colors.coralTint }, solidShadow(colors.coralShadow, DEPTH.small) ]}>
          <Text variant="small" style={{ color: colors.ink }}>{shownError}</Text>
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
        <Icon name="lock-closed-outline" size={15} tone="muted" />
        <Text variant="caption" tone="muted" style={{ flex: 1 }}>{en.community.privacy}</Text>
      </View>
    </BottomSheet>
  );
}
