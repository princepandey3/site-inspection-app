import { NavigatorScreenParams } from '@react-navigation/native';
import type { OfflinePhotoRecord } from '../services/offlineStore';

export type MainTabParamList = {
  Home: undefined;
  MyRFIs: undefined;
  Sync: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Splash: undefined;
  SignIn: undefined;
  MainTabs: NavigatorScreenParams<MainTabParamList>;
  RFIDetails: { rfiId: string };
  InspectionForm: { rfiId: string };
  InspectionDecision: {
    rfiId: string;
    notes?: string;
    photos?: OfflinePhotoRecord[];
    gps?: { lat: number; lng: number; accuracyMeters?: number };
  };
};
