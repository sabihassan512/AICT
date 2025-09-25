import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, Alert, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRequireAuth } from '@/utils/auth/useAuth';
import { Plus, Users, Copy, UserPlus, Settings } from 'lucide-react-native';
import * as Clipboard from 'expo-clipboard';

export default function GroupsScreen() {
  useRequireAuth();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showJoinForm, setShowJoinForm] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDescription, setNewGroupDescription] = useState('');
  const [joinCode, setJoinCode] = useState('');

  // Fetch user's groups
  const { data: groups = [], isLoading, refetch } = useQuery({
    queryKey: ['groups'],
    queryFn: async () => {
      const response = await fetch('/api/groups');
      if (!response.ok) throw new Error('Failed to fetch groups');
      return response.json();
    },
  });

  // Create group mutation
  const createGroupMutation = useMutation({
    mutationFn: async ({ name, description }) => {
      const response = await fetch('/api/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description }),
      });
      if (!response.ok) throw new Error('Failed to create group');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      setShowCreateForm(false);
      setNewGroupName('');
      setNewGroupDescription('');
      Alert.alert('Success', 'Group created successfully!');
    },
    onError: (error) => {
      Alert.alert('Error', 'Failed to create group');
    },
  });

  // Join group mutation
  const joinGroupMutation = useMutation({
    mutationFn: async (inviteCode) => {
      const response = await fetch('/api/groups/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invite_code: inviteCode }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to join group');
      }
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      setShowJoinForm(false);
      setJoinCode('');
      Alert.alert('Success', `Joined "${data.group.name}" successfully!`);
    },
    onError: (error) => {
      Alert.alert('Error', error.message);
    },
  });

  const handleCreateGroup = () => {
    if (!newGroupName.trim()) {
      Alert.alert('Error', 'Please enter a group name');
      return;
    }
    createGroupMutation.mutate({
      name: newGroupName.trim(),
      description: newGroupDescription.trim(),
    });
  };

  const handleJoinGroup = () => {
    if (!joinCode.trim()) {
      Alert.alert('Error', 'Please enter an invite code');
      return;
    }
    joinGroupMutation.mutate(joinCode.trim().toUpperCase());
  };

  const copyInviteCode = async (code) => {
    await Clipboard.setStringAsync(code);
    Alert.alert('Copied', 'Invite code copied to clipboard');
  };

  const formatMemberCount = (count) => {
    return count === 1 ? '1 member' : `${count} members`;
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#F9FAFB' }}>
      <StatusBar style="dark" />
      
      {/* Header */}
      <View style={{
        paddingTop: insets.top + 20,
        paddingHorizontal: 20,
        paddingBottom: 20,
        backgroundColor: 'white',
        borderBottomWidth: 1,
        borderBottomColor: '#E5E7EB',
      }}>
        <Text style={{ fontSize: 24, fontWeight: '700', color: '#111827', marginBottom: 8 }}>
          Groups
        </Text>
        <Text style={{ fontSize: 14, color: '#6B7280' }}>
          Manage your location sharing groups
        </Text>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20 }}>
        {/* Action buttons */}
        <View style={{ flexDirection: 'row', gap: 12, marginBottom: 24 }}>
          <TouchableOpacity
            onPress={() => setShowCreateForm(true)}
            style={{
              flex: 1,
              backgroundColor: '#3B82F6',
              paddingVertical: 12,
              paddingHorizontal: 16,
              borderRadius: 12,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <Plus size={20} color="white" />
            <Text style={{ color: 'white', fontWeight: '600' }}>Create Group</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            onPress={() => setShowJoinForm(true)}
            style={{
              flex: 1,
              backgroundColor: '#10B981',
              paddingVertical: 12,
              paddingHorizontal: 16,
              borderRadius: 12,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <UserPlus size={20} color="white" />
            <Text style={{ color: 'white', fontWeight: '600' }}>Join Group</Text>
          </TouchableOpacity>
        </View>

        {/* Create group form */}
        {showCreateForm && (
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
              Create New Group
            </Text>
            
            <TextInput
              value={newGroupName}
              onChangeText={setNewGroupName}
              placeholder="Group name"
              style={{
                borderWidth: 1,
                borderColor: '#D1D5DB',
                borderRadius: 8,
                paddingHorizontal: 12,
                paddingVertical: 10,
                marginBottom: 12,
                fontSize: 16,
              }}
            />
            
            <TextInput
              value={newGroupDescription}
              onChangeText={setNewGroupDescription}
              placeholder="Description (optional)"
              multiline
              numberOfLines={3}
              style={{
                borderWidth: 1,
                borderColor: '#D1D5DB',
                borderRadius: 8,
                paddingHorizontal: 12,
                paddingVertical: 10,
                marginBottom: 16,
                fontSize: 16,
                textAlignVertical: 'top',
              }}
            />
            
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity
                onPress={() => setShowCreateForm(false)}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  paddingHorizontal: 16,
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: '#D1D5DB',
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#6B7280', fontWeight: '500' }}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                onPress={handleCreateGroup}
                disabled={createGroupMutation.isPending}
                style={{
                  flex: 1,
                  backgroundColor: '#3B82F6',
                  paddingVertical: 10,
                  paddingHorizontal: 16,
                  borderRadius: 8,
                  alignItems: 'center',
                }}
              >
                {createGroupMutation.isPending ? (
                  <ActivityIndicator color="white" size="small" />
                ) : (
                  <Text style={{ color: 'white', fontWeight: '600' }}>Create</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Join group form */}
        {showJoinForm && (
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
              Join Group
            </Text>
            
            <TextInput
              value={joinCode}
              onChangeText={setJoinCode}
              placeholder="Enter invite code"
              autoCapitalize="characters"
              style={{
                borderWidth: 1,
                borderColor: '#D1D5DB',
                borderRadius: 8,
                paddingHorizontal: 12,
                paddingVertical: 10,
                marginBottom: 16,
                fontSize: 16,
                textAlign: 'center',
                letterSpacing: 2,
              }}
            />
            
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity
                onPress={() => setShowJoinForm(false)}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  paddingHorizontal: 16,
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: '#D1D5DB',
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#6B7280', fontWeight: '500' }}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                onPress={handleJoinGroup}
                disabled={joinGroupMutation.isPending}
                style={{
                  flex: 1,
                  backgroundColor: '#10B981',
                  paddingVertical: 10,
                  paddingHorizontal: 16,
                  borderRadius: 8,
                  alignItems: 'center',
                }}
              >
                {joinGroupMutation.isPending ? (
                  <ActivityIndicator color="white" size="small" />
                ) : (
                  <Text style={{ color: 'white', fontWeight: '600' }}>Join</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Groups list */}
        <View style={{ marginBottom: 20 }}>
          <Text style={{ fontSize: 18, fontWeight: '600', marginBottom: 16, color: '#111827' }}>
            Your Groups
          </Text>
          
          {isLoading ? (
            <View style={{ alignItems: 'center', paddingVertical: 40 }}>
              <ActivityIndicator size="large" color="#3B82F6" />
            </View>
          ) : groups.length === 0 ? (
            <View style={{
              backgroundColor: 'white',
              borderRadius: 12,
              padding: 24,
              alignItems: 'center',
            }}>
              <Users size={48} color="#9CA3AF" />
              <Text style={{ fontSize: 16, color: '#6B7280', marginTop: 12, textAlign: 'center' }}>
                No groups yet
              </Text>
              <Text style={{ fontSize: 14, color: '#9CA3AF', marginTop: 4, textAlign: 'center' }}>
                Create a group or join one with an invite code
              </Text>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              {groups.map((group) => (
                <View
                  key={group.id}
                  style={{
                    backgroundColor: 'white',
                    borderRadius: 12,
                    padding: 16,
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 1 },
                    shadowOpacity: 0.05,
                    shadowRadius: 2,
                    elevation: 2,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 16, fontWeight: '600', color: '#111827', marginBottom: 4 }}>
                        {group.name}
                      </Text>
                      {group.description && (
                        <Text style={{ fontSize: 14, color: '#6B7280', marginBottom: 8 }}>
                          {group.description}
                        </Text>
                      )}
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Users size={14} color="#6B7280" />
                          <Text style={{ fontSize: 12, color: '#6B7280' }}>
                            {formatMemberCount(group.member_count)}
                          </Text>
                        </View>
                        {group.is_admin && (
                          <View style={{
                            backgroundColor: '#FEF3C7',
                            paddingHorizontal: 6,
                            paddingVertical: 2,
                            borderRadius: 4,
                          }}>
                            <Text style={{ fontSize: 10, color: '#92400E', fontWeight: '500' }}>
                              ADMIN
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </View>
                  
                  {/* Invite code section */}
                  <View style={{
                    marginTop: 12,
                    paddingTop: 12,
                    borderTopWidth: 1,
                    borderTopColor: '#F3F4F6',
                  }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <View>
                        <Text style={{ fontSize: 12, color: '#6B7280', marginBottom: 2 }}>
                          Invite Code
                        </Text>
                        <Text style={{ fontSize: 16, fontWeight: '600', color: '#111827', letterSpacing: 1 }}>
                          {group.invite_code}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => copyInviteCode(group.invite_code)}
                        style={{
                          backgroundColor: '#F3F4F6',
                          padding: 8,
                          borderRadius: 8,
                        }}
                      >
                        <Copy size={16} color="#6B7280" />
                      </TouchableOpacity>
                    </View>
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