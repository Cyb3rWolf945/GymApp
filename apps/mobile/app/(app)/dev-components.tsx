import { type ReactNode, useState } from 'react';
import { View } from 'react-native';
import { Redirect } from 'expo-router';
import { type WeekChip } from '@gymapp/shared';
import { galleryEnabled } from '../../src/dev/gallery';
import { type Scheme, ThemeProvider, useTheme } from '../../src/theme';
import {
  Button, Card, Chip, DayChips, HeroCard, IconAction, ListRow, ListSection, PageHeader, PillButton, ProgressBar, ProgressRing, PromoBanner, Screen,
  SearchField, SegmentedControl, StatGrid, StatTile, Switch, Text, WheelPicker,
} from '../../src/ui';
import { wheelNumbers } from '../../src/ui/designLogic';

const CHIPS: WeekChip[] = [
  { day: 'mon', state: 'done', today: false },
  { day: 'tue', state: 'rest', today: false },
  { day: 'wed', state: 'planned', today: true },
  { day: 'thu', state: 'planned', today: false },
  { day: 'fri', state: 'rest', today: false },
  { day: 'sat', state: 'missed', today: false },
  { day: 'sun', state: 'rest', today: false },
];

/** A panel that draws its children with one theme, so dark and light sit side by side. */
function Panel({ scheme, children }: { scheme: Scheme; children: ReactNode }) {
  return (
    <ThemeProvider scheme={scheme}>
      <PanelBody scheme={scheme}>{children}</PanelBody>
    </ThemeProvider>
  );
}
function PanelBody({ scheme, children }: { scheme: Scheme; children: ReactNode }) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View testID={`gallery-${scheme}`} style={{ backgroundColor: colors.background, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.lg, flex: 1, minWidth: 320, borderWidth: 1, borderColor: colors.divider }}>
      <Text variant="heading">{scheme === 'dark' ? 'Dark' : 'Light'}</Text>
      {children}
    </View>
  );
}

function Samples() {
  const [period, setPeriod] = useState<'days' | 'weeks' | 'all'>('weeks');
  const [on, setOn] = useState(true);
  const [query, setQuery] = useState('');
  const [reps, setReps] = useState(8);
  return (
    <>
      <PageHeader title="Page title" subtitle="A short subtitle" actions={[{ icon: 'notifications-outline', label: 'Notifications', onPress: () => undefined, badge: true }, { icon: 'share-outline', label: 'Share', onPress: () => undefined }]} />
      <SegmentedControl label="Period" value={period} onChange={setPeriod} options={[{ value: 'days', label: 'Days' }, { value: 'weeks', label: 'Weeks' }, { value: 'all', label: 'All' }]} />
      <StatGrid stats={[{ icon: 'barbell-outline', value: '12', label: 'Workouts' }, { icon: 'speedometer-outline', value: '8.4k kg', label: 'Volume' }, { icon: 'trophy-outline', value: '5', label: 'Records' }, { icon: 'scale-outline', value: '-0.8 kg', label: 'Weight change' }]} />
      <HeroCard label="Calories left" value="1,240" unit="kcal" action={{ label: 'Log a meal', onPress: () => undefined }} />
      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
        <ProgressRing value={62} goal={100} label="62 percent" size={110}><Text variant="heading">62%</Text></ProgressRing>
        <IconAction icon="add" label="Add" onPress={() => undefined} filled />
        <IconAction icon="share-outline" label="Share" onPress={() => undefined} />
      </View>
      <DayChips chips={CHIPS} progress={0.5} />
      <ListSection title="List section" grouped>
        <ListRow icon="person-outline" label="Profile" value="A long value that is cut with an ellipsis at the end" onPress={() => undefined} />
        <ListRow icon="contrast-outline" label="Appearance" value="System" onPress={() => undefined} last />
      </ListSection>
      <ListSection title="Controls" grouped footer="A switch row, a search field and a wheel picker.">
        <ListRow icon="notifications-outline" iconTone="red" label="Reminders" subtitle="One a day, never on rest days" trailing={<Switch label="Reminders" value={on} onValueChange={setOn} />} />
        <ListRow icon="sync-outline" iconTone="green" label="Weekly update" value="On" onPress={() => undefined} last />
      </ListSection>
      <SearchField value={query} onChangeText={setQuery} accessibilityLabel="Search" />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <Button label="Filled" size="medium" onPress={() => undefined} />
        <Button label="Tinted" size="medium" variant="tinted" onPress={() => undefined} />
        <Button label="Grey" size="medium" variant="secondary" onPress={() => undefined} />
        <Button label="Plain" size="medium" variant="ghost" onPress={() => undefined} />
        <Button label="Delete" size="small" variant="danger" onPress={() => undefined} />
      </View>
      <WheelPicker label="Reps" value={reps} onChange={setReps} items={wheelNumbers(1, 30, 1).map((n) => ({ value: n, label: String(n) }))} />
      <PromoBanner icon="ribbon-outline" title="Try Pro free" body="A plain offer, no countdown." actionLabel="See plans" onAction={() => undefined} />
      <PillButton label="Start workout" icon="arrow-forward" onPress={() => undefined} />
      <Card style={{ gap: 12 }}>
        <Text variant="heading">Base pieces</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="Chip" selected onPress={() => undefined} />
          <Chip label="Idle" onPress={() => undefined} />
        </View>
        <ProgressBar step={3} total={5} label="3 of 5" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button label="Primary" onPress={() => undefined} />
          <Button label="Secondary" variant="secondary" onPress={() => undefined} />
        </View>
        <StatTile label="Weight" value="82.4" unit="kg" />
      </Card>
    </>
  );
}

/** Developer gallery: every design-system component, in dark and light. Not in production builds (redirects to Today). */
export default function ComponentGallery() {
  if (!galleryEnabled(process.env.EXPO_PUBLIC_DEV_GALLERY, __DEV__)) return <Redirect href="/" />;
  return (
    <Screen variant="dashboard">
      <PageHeader title="Components" subtitle="Dark and light, side by side." />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 24 }}>
        <Panel scheme="dark"><Samples /></Panel>
        <Panel scheme="light"><Samples /></Panel>
      </View>
    </Screen>
  );
}
