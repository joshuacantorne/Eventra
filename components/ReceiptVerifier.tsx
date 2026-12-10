import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import ActionSheet from '@/components/ActionSheet';
import AppButton from '@/components/AppButton';
import Field from '@/components/Field';
import Pill from '@/components/Pill';
import { COLORS } from '@/constants/colors';
import { verifyReceipt, type ReceiptCheck } from '@/lib/attendance';
import { formatDateTime } from '@/lib/format';
import { STATUS_LABEL, STATUS_TONE } from '@/lib/status';

// Staff type the receipt code a student shows them, and the server confirms it is real.
export default function ReceiptVerifier({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<ReceiptCheck | null>(null);

  const check = async () => {
    if (code.trim().length < 6) return setRes({ found: false, message: 'Enter the 8-character receipt code.' });
    setBusy(true);
    setRes(await verifyReceipt(code));
    setBusy(false);
  };

  return (
    <ActionSheet
      visible={visible}
      title="Verify a receipt"
      subtitle="Confirm a student's attendance proof"
      onClose={() => {
        setCode('');
        setRes(null);
        onClose();
      }}
    >
      <Field
        label="Receipt code"
        value={code}
        onChangeText={(t) => setCode(t.toUpperCase())}
        placeholder="e.g. 9F3A27C1"
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={12}
      />
      <View style={{ marginTop: 14 }}>
        <AppButton theme="primary" title="Verify" icon="shield-checkmark-outline" loading={busy} onPress={check} compact />
      </View>

      {res && (
        <View style={[styles.result, { backgroundColor: res.found ? COLORS.successBg : COLORS.dangerBg }]}>
          <Ionicons
            name={res.found ? 'shield-checkmark' : 'close-circle'}
            size={34}
            color={res.found ? COLORS.success : COLORS.danger}
          />
          {res.found ? (
            <>
              <Text style={styles.title}>Verified</Text>
              <Text style={styles.line}>{res.student}</Text>
              <Text style={styles.line}>{res.event}{res.venue ? ` · ${res.venue}` : ''}</Text>
              <Text style={styles.line}>{formatDateTime(res.scanned_at)}</Text>
              {res.status && <Pill label={STATUS_LABEL[res.status]} tone={STATUS_TONE[res.status]} />}
            </>
          ) : (
            <>
              <Text style={[styles.title, { color: COLORS.danger }]}>Not verified</Text>
              <Text style={styles.line}>{res.message}</Text>
            </>
          )}
        </View>
      )}
    </ActionSheet>
  );
}

const styles = StyleSheet.create({
  result: { alignItems: 'center', gap: 4, borderRadius: 16, padding: 16, marginTop: 14 },
  title: { fontSize: 18, fontWeight: '800', color: COLORS.success },
  line: { fontSize: 14, color: COLORS.textPrimary, textAlign: 'center', fontWeight: '600' },
});
