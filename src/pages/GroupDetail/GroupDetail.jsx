import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { groupService } from '../../services/groupService';

function GroupDetail() {
  const { id } = useParams();

  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadGroup = async () => {
      try {
        const data = await groupService.getGroup(id);
        setGroup(data);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    loadGroup();
  }, [id]);

  if (loading) {
    return <div>Loading group...</div>;
  }

  if (!group) {
    return <div>Group not found.</div>;
  }

  return (
    <div>
      <h1>{group.name}</h1>

      <p>
        Visibility: {group.is_public ? 'Public' : 'Private'}
      </p>

      <button onClick={() => groupService.joinGroup(group.id)}>
        Join Group
      </button>

      <button onClick={() => groupService.leaveGroup(group.id)}>
        Leave Group
      </button>
    </div>
  );
}

export default GroupDetail;
