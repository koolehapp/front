import { useState, useEffect, useCallback } from 'react';
import { backendApi } from '../../services/backendApi';
import { useToast } from '../../hooks/useToast';
import Button from '../../components/Button/Button';
import GroupMembersModal from '../../components/GroupMembersModal/GroupMembersModal';
import styles from './GroupsPage.module.css';

const GROUP_ACCENTS = ['#1aa0de', '#3fa005', '#f6c400', '#ff8c42', '#ff4b4b'];

export default function GroupsPage() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const { showToast } = useToast();

  const fetchGroups = useCallback(async () => {
    try {
      const data = await backendApi.groups.list();
      const normalized = (Array.isArray(data) ? data : data?.results || []).map((g, idx) => ({ 
        ...g, 
        accent: GROUP_ACCENTS[idx % GROUP_ACCENTS.length], 
        isMember: g.is_member ?? false, 
        members: g.members || [],
        membersCount: g.members?.length || g.member_count || 0
      }));
      setGroups(normalized);
    } catch (err) { 
      showToast(err.message, 'error'); 
    } finally { 
      setLoading(false); 
    }
  }, [showToast]);

  useEffect(() => { fetchGroups(); }, [fetchGroups]);

  const handleToggleMembership = async (group) => {
    setActionLoading(group.id);
    try {
      const endpoint = group.isMember ? 'leave' : 'join';
      await backendApi.groups[endpoint](group.id);
      showToast(group.isMember ? 'از گروه خارج شدی' : 'عضویت انجام شد', 'success');
      await fetchGroups();
    } catch (err) { 
      showToast(err.message, 'error'); 
    } finally { 
      setActionLoading(null); 
    }
  };

  if (loading) return <div className={styles.loading}>در حال بارگذاری گروه‌ها...</div>;
  
  return (
    <div className={styles.container}>
      {selectedGroup && (
        <GroupMembersModal 
          group={selectedGroup} 
          onClose={() => setSelectedGroup(null)} 
          onToggleMembership={handleToggleMembership} 
          membershipLoading={actionLoading === selectedGroup.id} 
        />
      )}
      
      <div className={styles.header}>
        <h2>گروه‌های من</h2>
        <Button size="sm" fullWidth={false} variant="primary">➕ گروه جدید</Button>
      </div>
      
      {groups.length === 0 ? (
        <div className={styles.empty}>
          <p>😊 هنوز عضو هیچ گروهی نیستی</p>
          <Button variant="outline" size="sm" fullWidth={false}>کشف گروه‌ها</Button>
        </div>
      ) : (
        <div className={styles.grid}>
          {groups.map(group => (
            <div key={group.id} className={styles.card}>
              <div className={styles.cardHeader}>
                <div className={styles.avatar} style={{ backgroundColor: group.accent }}>
                  {group.name?.[0] || 'G'}
                </div>
                <div className={styles.cardInfo}>
                  <h3>{group.name}</h3>
                  <div className={styles.meta}>
                    <span>👥 {group.membersCount} عضو</span>
                    <span>📋 {group.assignmentsCount || 0} تکلیف</span>
                  </div>
                </div>
              </div>
              
              {group.description && (
                <p className={styles.description}>{group.description}</p>
              )}
              
              <div className={styles.cardActions}>
                <Button 
                  size="sm" 
                  variant={group.isMember ? 'outline' : 'primary'} 
                  fullWidth={false}
                  onClick={() => handleToggleMembership(group)} 
                  loading={actionLoading === group.id}
                >
                  {group.isMember ? '🚪 خروج از گروه' : '✅ عضویت در گروه'}
                </Button>
                <Button 
                  size="sm" 
                  variant="outline" 
                  fullWidth={false}
                  onClick={() => setSelectedGroup(group)}
                >
                  👥 مشاهده اعضا
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
