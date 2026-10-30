import { useEffect, useState } from 'react';
import { groupService } from '../../services/groupService';

function Assignments() {
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadAssignments() {
      try {
        const data = await groupService.getAssignments();
        setAssignments(data);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    }

    loadAssignments();
  }, []);

  if (loading) {
    return <div>Loading assignments...</div>;
  }

  return (
    <div>
      <h1>Assignments</h1>

      {assignments.length === 0 ? (
        <p>No assignments available.</p>
      ) : (
        assignments.map((assignment) => (
          <div key={assignment.id}>
            <h3>{assignment.title}</h3>
            <p>{assignment.description}</p>

            {assignment.is_approved ? (
              <span>Approved</span>
            ) : (
              <button onClick={() => groupService.approveAssignment(assignment.id)}>
                Approve Assignment
              </button>
            )}
          </div>
        ))
      )}
    </div>
  );
}

export default Assignments;
