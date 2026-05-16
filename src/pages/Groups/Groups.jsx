import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { groupService } from '../../services/groupService';

function Groups() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadGroups = async () => {
      try {
        const data = await groupService.getGroups();

        if (Array.isArray(data)) {
          setGroups(data);
        } else if (Array.isArray(data.results)) {
          setGroups(data.results);
        } else {
          setGroups([]);
        }
      } catch (error) {
        console.error(error);
        setGroups([]);
      } finally {
        setLoading(false);
      }
    };

    loadGroups();
  }, []);

  if (loading) {
    return <div>Loading groups...</div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <h1>Groups</h1>
        <Link to="/groups/new">Create Group</Link>
      </div>

      {groups.length === 0 ? (
        <p>No groups yet.</p>
      ) : (
        groups.map((group) => (
          <div key={group.id}>
            <Link to={`/groups/${group.id}`}>
              <h3>{group.name}</h3>
            </Link>
          </div>
        ))
      )}
    </div>
  );
}

export default Groups;
