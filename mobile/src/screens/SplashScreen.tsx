import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { spacing } from '../theme/theme';
import { loadMobileAuthToken } from '../services/api';

type Props = NativeStackScreenProps<RootStackParamList, 'Splash'>;

export default function SplashScreen({ navigation }: Props) {
  useEffect(() => {
    let active = true;
    loadMobileAuthToken().then((token) => {
      if (active && token) {
        navigation.replace('MainTabs', { screen: 'Home' });
      }
    });
    return () => {
      active = false;
    };
  }, [navigation]);
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom', 'left', 'right']}>
      {/* Subtle Background Decorative Rings */}
      <View style={styles.bgDecorContainer} pointerEvents="none">
        <View style={styles.outerRing} />
        <View style={styles.innerRing} />
      </View>

      <View style={styles.main}>
        <View style={styles.topSpacer} />

        {/* Center Hero Section */}
        <View style={styles.hero}>
          <View style={styles.logoBox}>
            <MaterialIcons name="hexagon" size={44} color="#fea619" />
            <View style={styles.logoCenterDot} />
          </View>

          <Text style={styles.brand}>Rowdic</Text>
          <Text style={styles.title}>SITE INSPECTION</Text>
          <Text style={styles.subtitle}>
            Fast, offline-ready highway &amp; civil inspections.
          </Text>

          <View style={styles.badgesRow}>
            <View style={styles.pill}>
              <View style={styles.greenDot} />
              <Text style={styles.pillText}>Offline Ready</Text>
            </View>
            <View style={styles.pill}>
              <MaterialIcons name="my-location" size={14} color="#fea619" />
              <Text style={styles.pillText}>GPS Active</Text>
            </View>
          </View>
        </View>

        {/* Bottom Action Area */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => navigation.navigate('SignIn')}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryBtnText}>Get Started</Text>
            <MaterialIcons name="arrow-forward" size={20} color="#fea619" />
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9ff',
  },
  bgDecorContainer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: 'center',
    alignItems: 'center',
    opacity: 0.06,
  },
  outerRing: {
    width: 300,
    height: 300,
    borderRadius: 150,
    borderWidth: 1.5,
    borderColor: '#0b1c30',
    borderStyle: 'dashed',
  },
  innerRing: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 1,
    borderColor: '#0b1c30',
  },
  main: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: 36,
  },
  topSpacer: {
    height: 16,
  },
  hero: {
    alignItems: 'center',
  },
  logoBox: {
    width: 96,
    height: 96,
    borderRadius: 20,
    backgroundColor: '#0F172A',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 8,
  },
  logoCenterDot: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#0F172A',
  },
  brand: {
    fontSize: 36,
    fontWeight: '800',
    color: '#0b1c30',
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    color: '#855300',
    letterSpacing: 2.2,
    textTransform: 'uppercase',
    marginBottom: 14,
  },
  subtitle: {
    fontSize: 16,
    color: '#45464d',
    textAlign: 'center',
    lineHeight: 24,
    maxWidth: 260,
    marginBottom: 28,
  },
  badgesRow: {
    flexDirection: 'row',
    gap: 12,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(198, 198, 205, 0.4)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  greenDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#009668',
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0b1c30',
  },
  footer: {
    gap: 10,
    paddingTop: 16,
  },
  primaryBtn: {
    height: 56,
    backgroundColor: '#0F172A',
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 4,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
