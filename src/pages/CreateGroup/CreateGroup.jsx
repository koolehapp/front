import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { groupService } from '../../services/groupService';

function CreateGroup() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: '',
    is_public: false,
  });

  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    setLoading(true);

    try {
      const group = await groupService.createGroup(formData);
      navigate(`/groups/${group.id}`);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1>Create Group</h1>

      <form onSubmit={handleSubmit}>
        <input
          type="text"
          placeholder="Group name"
          value={formData.name}
          onChange={(e) =>
            setFormData({ ...formData, name: e.target.value })
          }
          required
        />

        <label>
          <input
            type="checkbox"
            checked={formData.is_public}
            onChange={(e) =>
              setFormData({
                ...formData,
                is_public: e.target.checked,
              })
            }
          />
          Public Group
        </label>

        <button type="submit" disabled={loading}>
          {loading ? 'Creating...' : 'Create Group'}
        </button>
      </form>
    </div>
  );
}

export default CreateGroup;
