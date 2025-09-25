import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, ActivityIndicator, TextInput } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRequireAuth } from '@/utils/auth/useAuth';
import { Shield, AlertTriangle, Camera, Phone, MessageSquare, Clock } from 'lucide-react-native';
import * as Location from 'expo-location';
import { CameraView, useCameraPermissions } from 'expo-camera';

export default function EmergencyScreen() {
  useRequireAuth();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  
  const [currentLocation, setCurrentLocation] = useState(null);
  const [emergencyMessage, setEmergencyMessage] = useState('');
  const [showCamera, setShowCamera] = useState(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [locationPermission, setLocationPermission] = useState(null);

  // Request location permissions
  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      setLocationPermission(status === 'granted');
    })();
  }, []);

  // Get current location
  useEffect(() => {
    if (locationPermission) {
      getCurrentLocation();
    }
  }, [locationPermission]);

  const getCurrentLocation = async () => {
    try {
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      setCurrentLocation({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });
    } catch (error) {
      console.error('Error getting location:', error);
    }
  };

  // Fetch emergency alerts history
  const { data: alerts = [], isLoading } = useQuery({
    queryKey: ['emergencyAlerts'],
    queryFn: async () => {
      const response = await fetch('/api/emergency');
      if (!response.ok) throw new Error('Failed to fetch emergency alerts');
      return response.json();
    },
  });

  // Send emergency alert mutation
  const sendAlertMutation = useMutation({
    mutationFn: async ({ message, photoUrl }) => {
      if (!currentLocation) {
        throw new Error('Location not available');
      }
      
      const response = await fetch('/api/emergency', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          latitude: currentLocation.latitude,
          longitude: currentLocation.longitude,
          message: message || 'Emergency alert',
          photo_url: photoUrl,
        }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to send emergency alert');
      }
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['emergencyAlerts'] });
      setEmergencyMessage('');
      Alert.alert(
        'Emergency Alert Sent',
        `Alert sent to ${data.contacts_notified} emergency contacts`,
        [{ text: 'OK' }]
      );
    },
    onError: (error) => {
      Alert.alert('Error', error.message);
    },
  });

  const handleSendEmergencyAlert = () => {
    Alert.alert(
      'Send Emergency Alert',
      'This will immediately send your location and message to your emergency contacts. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send Alert',
          style: 'destructive',
          onPress: () => {
            sendAlertMutation.mutate({
              message: emergencyMessage.trim() || 'Emergency alert',
            });
          },
        },
      ]
    );
  };

  const handleQuickAlert = (type) => {
    const messages = {
      help: 'I need help! Please check on me.',
      medical: 'Medical emergency! Please send help.',
      safety: 'I feel unsafe. Please contact me.',
    };
    
    sendAlertMutation.mutate({
      message: messages[type],
    });
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
  };

  if (!locationPermission) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
        <StatusBar style="dark" />
        <AlertTriangle size={64} color="#EF4444" />
        <Text style={{ fontSize: 18, textAlign: 'center', marginTop: 16, marginBottom: 20 }}>
          Location permission is required for emergency features
        </Text>
        <TouchableOpacity
          onPress={() => Location.requestForegroundPermissionsAsync()}
          style={{
            backgroundColor: '#EF4444',
            paddingHorizontal: 20,
            paddingVertical: 12,
            borderRadius: 8,
          }}
        >
          <Text style={{ color: 'white', fontWeight: '600' }}>Enable Location</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#F9FAFB' }}>
      <StatusBar style="dark" />
      
      {/* Header */}
      <View style={{
        paddingTop: insets.top + 20,
        paddingHorizontal: 20,
        paddingBottom: 20,
        backgroundColor: '#EF4444',
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 }}>
          <Shield size={28} color="white" />
          <Text style={{ fontSize: 24, fontWeight: '700', color: 'white' }}>
            Emergency
          </Text>
        </View>
        <Text style={{ fontSize: 14, color: '#FEE2E2' }}>
          Send alerts to your emergency contacts
        </Text>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20 }}>
        {/* Emergency SOS Button */}
        <View style={{
          backgroundColor: 'white',
          borderRadius: 16,
          padding: 24,
          marginBottom: 24,
          alignItems: 'center',
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.1,
          shadowRadius: 4,
          elevation: 3,
        }}>
          <TouchableOpacity
            onPress={handleSendEmergencyAlert}
            disabled={sendAlertMutation.isPending || !currentLocation}
            style={{
              width: 120,
              height: 120,
              borderRadius: 60,
              backgroundColor: '#EF4444',
              justifyContent: 'center',
              alignItems: 'center',
              marginBottom: 16,
              shadowColor: '#EF4444',
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.3,
              shadowRadius: 8,
              elevation: 6,
            }}
          >
            {sendAlertMutation.isPending ? (
              <ActivityIndicator color="white" size="large" />
            ) : (
              <Text style={{ color: 'white', fontSize: 24, fontWeight: '700' }}>
                SOS
              </Text>
            )}
          </TouchableOpacity>
          
          <Text style={{ fontSize: 18, fontWeight: '600', color: '#111827', marginBottom: 8 }}>
            Emergency Alert
          </Text>
          <Text style={{ fontSize: 14, color: '#6B7280', textAlign: 'center' }}>
            Tap to send your location and message to emergency contacts
          </Text>
        </View>

        {/* Custom Message */}
        <View style={{
          backgroundColor: 'white',
          borderRadius: 12,
          padding: 16,
          marginBottom: 20,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.05,
          shadowRadius: 2,
          elevation: 2,
        }}>
          <Text style={{ fontSize: 16, fontWeight: '600', marginBottom: 12 }}>
            Custom Message
          </Text>
          
          <TextInput
            value={emergencyMessage}
            onChangeText={setEmergencyMessage}
            placeholder="Add a custom message (optional)"
            multiline
            numberOfLines={3}
            style={{
              borderWidth: 1,
              borderColor: '#D1D5DB',
              borderRadius: 8,
              paddingHorizontal: 12,
              paddingVertical: 10,
              fontSize: 16,
              textAlignVertical: 'top',
            }}
          />
        </View>

        {/* Quick Alert Buttons */}
        <View style={{
          backgroundColor: 'white',
          borderRadius: 12,
          padding: 16,
          marginBottom: 20,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.05,
          shadowRadius: 2,
          elevation: 2,
        }}>
          <Text style={{ fontSize: 16, fontWeight: '600', marginBottom: 16 }}>
            Quick Alerts
          </Text>
          
          <View style={{ gap: 12 }}>
            <TouchableOpacity
              onPress={() => handleQuickAlert('help')}
              disabled={sendAlertMutation.isPending}
              style={{
                backgroundColor: '#F59E0B',
                paddingVertical: 12,
                paddingHorizontal: 16,
                borderRadius: 8,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <AlertTriangle size={20} color="white" />
              <Text style={{ color: 'white', fontWeight: '600', flex: 1 }}>
                I need help
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              onPress={() => handleQuickAlert('medical')}
              disabled={sendAlertMutation.isPending}
              style={{
                backgroundColor: '#EF4444',
                paddingVertical: 12,
                paddingHorizontal: 16,
                borderRadius: 8,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <Phone size={20} color="white" />
              <Text style={{ color: 'white', fontWeight: '600', flex: 1 }}>
                Medical emergency
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              onPress={() => handleQuickAlert('safety')}
              disabled={sendAlertMutation.isPending}
              style={{
                backgroundColor: '#7C3AED',
                paddingVertical: 12,
                paddingHorizontal: 16,
                borderRadius: 8,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <Shield size={20} color="white" />
              <Text style={{ color: 'white', fontWeight: '600', flex: 1 }}>
                Safety concern
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Recent Alerts */}
        <View style={{
          backgroundColor: 'white',
          borderRadius: 12,
          padding: 16,
          marginBottom: 20,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.05,
          shadowRadius: 2,
          elevation: 2,
        }}>
          <Text style={{ fontSize: 16, fontWeight: '600', marginBottom: 16 }}>
            Recent Alerts
          </Text>
          
          {isLoading ? (
            <ActivityIndicator size="small" color="#3B82F6" />
          ) : alerts.length === 0 ? (
            <Text style={{ color: '#6B7280', textAlign: 'center', paddingVertical: 20 }}>
              No emergency alerts sent yet
            </Text>
          ) : (
            <View style={{ gap: 12 }}>
              {alerts.slice(0, 5).map((alert) => (
                <View
                  key={alert.id}
                  style={{
                    borderLeftWidth: 3,
                    borderLeftColor: '#EF4444',
                    paddingLeft: 12,
                    paddingVertical: 8,
                  }}
                >
                  <Text style={{ fontSize: 14, fontWeight: '500', color: '#111827', marginBottom: 4 }}>
                    {alert.message}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Clock size={12} color="#6B7280" />
                    <Text style={{ fontSize: 12, color: '#6B7280' }}>
                      {formatDate(alert.created_at)}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}