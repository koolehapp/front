import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../services/api";
import { backendApi } from "../../services/backendApi";
import { useToast } from "../../hooks/useToast";
import Button from "../../components/Button/Button";
import DeckCard from "../../components/DeckCard/DeckCard";
import Loader from "../../components/Loader/Loader";
import GroupMembersModal from "../../components/GroupMembersModal/GroupMembersModal";
import { getDashboardCache, setDashboardCache } from "../../state/dashboardCache";
import styles from "./Dashboard.module.css";

const dateFormatter = new Intl.DateTimeFormat("fa-IR", {
    day: "numeric",
    month: "short",
});

const numberFormatter = new Intl.NumberFormat("fa-IR");

const GROUP_ACCENTS = ["#1aa0de", "#3fa005", "#f6c400", "#ff8c42", "#ff4b4b"];


const ROLE_LABELS = {
    owner: "مالک",
    admin: "ادمین",
    teacher: "مربی",
    member: "عضو",
    student: "دانشجو",
};

const normalizeCollection = (payload) => {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.results)) return payload.results;
    if (Array.isArray(payload?.data)) return payload.data;
    return [];
};

const toDate = (value) => {
    if (!value) return null;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const toTruthy = (value) => {
    if (typeof value === "boolean") return value;
    const normalized = String(value ?? "")
        .toLowerCase()
        .trim();
    return ["1", "true", "yes", "ok", "y"].includes(normalized);
};

const getDayDiff = (date) => {
    if (!date) return null;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const compare = new Date(date);
    compare.setHours(0, 0, 0, 0);

    return Math.round((compare - today) / 86400000);
};

const normalizeAssignmentStatus = (assignment, dueDate) => {
    const rawStatus = String(
        assignment.status ?? assignment.state ?? assignment.result ?? "",
    ).toLowerCase();

    if (
        assignment.is_completed ||
        assignment.completed ||
        rawStatus.includes("done") ||
        rawStatus.includes("complete") ||
        rawStatus.includes("submitted") ||
        assignment.is_approved
    ) {
        return "done";
    }

    if (
        rawStatus.includes("active") ||
        rawStatus.includes("progress") ||
        rawStatus.includes("ongoing")
    ) {
        return "active";
    }

    if (rawStatus.includes("late") || rawStatus.includes("overdue")) {
        return "overdue";
    }

    const dayDiff = getDayDiff(dueDate);
    if (dayDiff !== null && dayDiff < 0) {
        return "overdue";
    }

    return "pending";
};

const formatDueDate = (date) => {
    if (!date) return "نداره";
    return dateFormatter.format(date);
};

const formatDueHint = (date) => {
    const dayDiff = getDayDiff(date);
    if (dayDiff === null) return "";
    if (dayDiff === 0) return "تحویل امروز";
    if (dayDiff === 1) return "تحویل فردا";
    if (dayDiff > 1) return `${numberFormatter.format(dayDiff)} روز دیگر`;
    return `${numberFormatter.format(Math.abs(dayDiff))} روز گذشته`;
};

const toCount = (...candidates) => {
    for (const value of candidates) {
        if (Number.isFinite(value)) return value;
    }
    return 0;
};

const normalizeAssignments = (payload) =>
    normalizeCollection(payload).map((item, index) => {
        const dueDate = toDate(
            item.ends_at ??
                item.due_date ??
                item.deadline ??
                item.due_at ??
                item.end_date ??
                null,
        );
        const progressValue = Number(
            item.progress ?? item.percent ?? item.completion_rate ?? Number.NaN,
        );

        return {
            id: item.id ?? item.code ?? `assignment-${index}`,
            title: item.title ?? item.name ?? "تکلیف بدون عنوان",
            description: item.description ?? item.instructions ?? "",
            deckCode:
                item.deck_code ??
                item.deck?.code ??
                (typeof item.deck === "string" ? item.deck : null),
            deckTitle: item.deck_title ?? item.deck?.title ?? "",
            dueDate,
            dueLabel: formatDueDate(dueDate),
            dueHint: formatDueHint(dueDate),
            status: normalizeAssignmentStatus(item, dueDate),
            progress:
                Number.isFinite(progressValue) && progressValue >= 0
                    ? Math.min(progressValue, 100)
                    : null,
            isApproved: Boolean(item.is_approved),
            canApprove: toTruthy(item.can_approve),
            groupId: item.group,
            raw: item,
        };
    });

const normalizeMember = (member, index, groupName) => {
    // اگر member یک رشته بود (یوزرنیم)
    if (typeof member === "string") {
        return {
            id: member,
            name: member,
            username: member,
            groupName,
            roleLabel: "عضو",
        };
    }
    // حالت آبجکت
    return {
        id:
            member?.id ??
            member?.user_id ??
            member?.username ??
            `${groupName}-${index}`,
        name:
            member?.name ??
            member?.full_name ??
            member?.username ??
            `عضو ${index + 1}`,
        username: member?.username ?? "",
        groupName,
        roleLabel:
            ROLE_LABELS[
                String(member?.role ?? member?.user_role ?? "").toLowerCase()
            ] ||
            member?.role ||
            member?.user_role ||
            "عضو",
    };
};

const normalizeGroups = (payload) =>
    normalizeCollection(payload).map((item, index) => {
        const roleRaw = String(item.role ?? item.user_role ?? "").toLowerCase();
        const members = Array.isArray(item.members)
            ? item.members.map((member, memberIndex) =>
                  normalizeMember(
                      member,
                      memberIndex,
                      item.name ?? item.title ?? "گروه",
                  ),
              )
            : [];

        return {
            id: item.id ?? item.code ?? `group-${index}`,
            name: item.name ?? item.title ?? "گروه بدون نام",
            description: item.description ?? item.bio ?? "",
            membersCount: toCount(
                item.member_count,
                item.members_count,
                item.user_count,
                members.length,
            ),
            assignmentsCount: toCount(
                item.assignment_count,
                item.assignments_count,
                item.active_assignments,
                item.pending_assignments,
            ),
            roleLabel:
                ROLE_LABELS[roleRaw] || item.role || item.user_role || "عضو",
            accent: GROUP_ACCENTS[index % GROUP_ACCENTS.length],
            members,
            isMember: Boolean(
                item.is_member ??
                (roleRaw === "member" ||
                    roleRaw === "owner" ||
                    roleRaw === "admin" ||
                    members.length),
            ),
        };
    });

const capitalize = (value) =>
    value ? value.charAt(0).toUpperCase() + value.slice(1) : "";

export default function Dashboard() {
    const [decks, setDecks] = useState([]);
    const [assignments, setAssignments] = useState([]);
    const [groups, setGroups] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");
    const [mobileBoardTab, setMobileBoardTab] = useState("assignments");
    const [groupActionLoading, setGroupActionLoading] = useState("");
    const [assignmentActionLoading, setAssignmentActionLoading] = useState("");
    const [reviewAllLoading, setReviewAllLoading] = useState(false);
    const [selectedGroup, setSelectedGroup] = useState(null);
    const [assignmentModal, setAssignmentModal] = useState({
        isOpen: false,
        mode: "create",
        assignmentId: null,
        groupId: "",
        title: "",
        description: "",
    });
    const { showToast } = useToast();
    const navigate = useNavigate();

    const fetchDashboardData = useCallback(
        async ({ silent = false } = {}) => {
            if (silent) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError("");

            try {
                const [decksResult, assignmentsResult, groupsResult] =
                    await Promise.allSettled([
                        backendApi.decks.list(),
                        backendApi.assignments.list(),
                        backendApi.groups.list(),
                    ]);

                let nextDecks = [];
                let nextAssignments = [];
                let nextGroups = [];

                if (decksResult.status === "fulfilled") {
                    nextDecks = normalizeCollection(decksResult.value);
                } else {
                    const deckError =
                        decksResult.reason?.message ||
                        "خطا در بارگذاری دسته کارت‌ها";
                    setError(deckError);
                    showToast(deckError, "error");
                }

                if (assignmentsResult.status === "fulfilled") {
                    nextAssignments = normalizeAssignments(assignmentsResult.value);
                }

                if (groupsResult.status === "fulfilled") {
                    nextGroups = normalizeGroups(groupsResult.value);
                }

                setDecks(nextDecks);
                setAssignments(nextAssignments);
                setGroups(nextGroups);
                setDashboardCache({
                    decks: nextDecks,
                    assignments: nextAssignments,
                    groups: nextGroups,
                });

                const failedSections = [];
                if (assignmentsResult.status === "rejected")
                    failedSections.push("تکالیف");
                if (groupsResult.status === "rejected")
                    failedSections.push("گروه‌ها");

                if (failedSections.length) {
                    showToast(
                        `نمایش ${failedSections.join(" و ")} فعلا در دسترس نیست`,
                        "info",
                    );
                }
            } catch (err) {
                setError(err.message || "خطا در بارگذاری داده‌ها");
                showToast(err.message, "error");
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        },
        [showToast],
    );

    useEffect(() => {
        const cachedData = getDashboardCache();
        if (cachedData) {
            setDecks(cachedData.decks);
            setAssignments(cachedData.assignments);
            setGroups(cachedData.groups);
            setLoading(false);
            return;
        }
        fetchDashboardData();
    }, [fetchDashboardData]);

    const postFirstAvailable = async (endpoints, data = null) => {
        let lastError;
        for (const endpoint of endpoints) {
            try {
                await api(endpoint, "POST", data);
                return;
            } catch (err) {
                lastError = err;
            }
        }
        throw lastError || new Error("عملیات انجام نشد");
    };

    const openCreateAssignmentModal = () => {
        const memberGroups = groups.filter((group) => group.isMember);
        if (!memberGroups.length) {
            showToast("برای ساخت تکلیف باید عضو یک گروه باشید", "info");
            return;
        }

        setAssignmentModal({
            isOpen: true,
            mode: "create",
            assignmentId: null,
            groupId: String(memberGroups[0].id),
            title: "",
            description: "",
        });
    };

    const openEditAssignmentModal = (assignment) => {
        setAssignmentModal({
            isOpen: true,
            mode: "edit",
            assignmentId: assignment.id,
            groupId: assignment.groupId ? String(assignment.groupId) : "",
            title: assignment.title ?? "",
            description: assignment.description ?? "",
        });
    };

    const closeAssignmentModal = () => {
        setAssignmentModal((prev) => ({ ...prev, isOpen: false }));
    };

    const handleAssignmentModalChange = (field, value) => {
        setAssignmentModal((prev) => ({ ...prev, [field]: value }));
    };

    const handleSubmitAssignmentModal = async (e) => {
        e.preventDefault();
        const title = assignmentModal.title.trim();
        if (!title) {
            showToast("عنوان تکلیف الزامی است", "error");
            return;
        }

        if (assignmentModal.mode === "create") {
            const groupId = Number(assignmentModal.groupId);
            if (!Number.isFinite(groupId)) {
                showToast("شناسه گروه معتبر نیست", "error");
                return;
            }

            setAssignmentActionLoading("create");
            try {
                await backendApi.assignments.create({
                    group: groupId,
                    title,
                    description: assignmentModal.description,
                });
                showToast("تکلیف ساخته شد", "success");
                closeAssignmentModal();
                await fetchDashboardData({ silent: true });
            } catch (err) {
                showToast(err.message || "ساخت تکلیف ناموفق بود", "error");
            } finally {
                setAssignmentActionLoading("");
            }
            return;
        }

        if (!assignmentModal.assignmentId) return;

        const loadingKey = `${assignmentModal.assignmentId}-edit`;
        setAssignmentActionLoading(loadingKey);
        try {
            await backendApi.assignments.partialUpdate(assignmentModal.assignmentId, {
                title,
                description: assignmentModal.description,
            });
            showToast("تکلیف ویرایش شد", "success");
            closeAssignmentModal();
            await fetchDashboardData({ silent: true });
        } catch (err) {
            showToast(err.message || "ویرایش تکلیف ناموفق بود", "error");
        } finally {
            setAssignmentActionLoading("");
        }
    };

    const handleDeleteAssignment = async (assignment) => {
        if (!window.confirm("این تکلیف حذف شود؟")) return;

        setAssignmentActionLoading(`${assignment.id}-delete`);
        try {
            await backendApi.assignments.destroy(assignment.id);
            showToast("تکلیف حذف شد", "success");
            await fetchDashboardData({ silent: true });
        } catch (err) {
            showToast(err.message || "حذف تکلیف ناموفق بود", "error");
        } finally {
            setAssignmentActionLoading("");
        }
    };

    const handleApproveAssignment = async (assignment) => {
        setAssignmentActionLoading(`${assignment.id}-approve`);
        try {
            try {
                await backendApi.assignments.approve(assignment.id, {});
            } catch (firstError) {
                if (!assignment.groupId) {
                    throw firstError;
                }

                const fallbackPayload = {
                    group: assignment.groupId,
                    title: assignment.raw?.title ?? assignment.title,
                    description:
                        assignment.raw?.description ??
                        assignment.description ??
                        "",
                };

                if (assignment.raw?.ends_at) {
                    fallbackPayload.ends_at = assignment.raw.ends_at;
                }

                await backendApi.assignments.approve(
                    assignment.id,
                    fallbackPayload,
                );
            }

            showToast("تکلیف تایید شد", "success");
            await fetchDashboardData({ silent: true });
        } catch (err) {
            showToast(err.message || "تایید تکلیف ناموفق بود", "error");
        } finally {
            setAssignmentActionLoading("");
        }
    };

    const handleGroupMembership = async (group) => {
        const isLeaving = group.isMember;
        setGroupActionLoading(String(group.id));

        try {
            if (isLeaving) {
                await postFirstAvailable([
                    `/groups/${group.id}/leave/`,
                    `/groups/${group.id}/members/leave/`,
                    `/groups/${group.id}/toggle_membership/`,
                ]);
                showToast("از گروه خارج شدی", "success");
            } else {
                await postFirstAvailable([
                    `/groups/${group.id}/join/`,
                    `/groups/${group.id}/members/join/`,
                    `/groups/${group.id}/toggle_membership/`,
                ]);
                showToast("عضویت گروه انجام شد", "success");
            }
            await fetchDashboardData({ silent: true });
        } catch (err) {
            showToast(err.message || "عملیات عضویت/خروج ناموفق بود", "error");
        } finally {
            setGroupActionLoading("");
        }
    };

    const handleGroupClick = (group) => {
        setSelectedGroup(group);
    };

    const handleReviewAll = async () => {
        setReviewAllLoading(true);
        try {
            const cards = await backendApi.study.dueCards();
            if (!cards || cards.length === 0) {
                showToast("کارتی برای مرور وجود ندارد", "info");
                setReviewAllLoading(false);
                return;
            }

            navigate("/study", {
                state: {
                    prefetchedCards: cards,
                    prefetchedDeckCode: null,
                },
            });
        } catch (err) {
            showToast(err.message || "خطا در دریافت کارت‌های مرور", "error");
            setReviewAllLoading(false);
        }
    };

    const handleLogout = () => {
        localStorage.removeItem("access_token");
        navigate('/login');
    };

    const handleOpenAssignment = (assignment) => {
        if (assignment.deckCode) {
            navigate(`/study/${assignment.deckCode}`);
            return;
        }

        navigate("/study");
    };

    const getGroupInitial = (name) => {
        const safeName = String(name || "").trim();
        return safeName ? safeName[0] : "G";
    };

    if (loading) {
        return <Loader />;
    }

    if (error && !decks.length && !assignments.length && !groups.length) {
        return (
            <div className={styles.error}>
                <p>خطا در بارگذاری</p>
                <Button
                    variant="outline"
                    onClick={() => fetchDashboardData()}
                    className={styles.retryBtn}
                    loading={loading}
                    loadingType="button"
                >
                    تلاش مجدد
                </Button>
            </div>
        );
    }

    return (
        <>
            <GroupMembersModal
                group={selectedGroup}
                onClose={() => setSelectedGroup(null)}
                onToggleMembership={handleGroupMembership}
                membershipLoading={
                    groupActionLoading !== "" &&
                    selectedGroup &&
                    groupActionLoading === String(selectedGroup.id)
                }
            />
            {assignmentModal.isOpen && (
                <div
                    className={styles.assignmentModalOverlay}
                    onClick={closeAssignmentModal}
                >
                    <div
                        className={styles.assignmentModalContent}
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className={styles.assignmentModalHeader}>
                            <h3>
                                {assignmentModal.mode === "create"
                                    ? "تکلیف جدید"
                                    : "ویرایش تکلیف"}
                            </h3>
                            <button
                                type="button"
                                className={styles.assignmentModalClose}
                                onClick={closeAssignmentModal}
                            >
                                ✕
                            </button>
                        </div>
                        <form
                            className={styles.assignmentModalForm}
                            onSubmit={handleSubmitAssignmentModal}
                        >
                            {assignmentModal.mode === "create" && (
                                <label className={styles.assignmentModalField}>
                                    <span>گروه</span>
                                    <select
                                        value={assignmentModal.groupId}
                                        onChange={(event) =>
                                            handleAssignmentModalChange(
                                                "groupId",
                                                event.target.value,
                                            )
                                        }
                                        required
                                    >
                                        {groups
                                            .filter((group) => group.isMember)
                                            .map((group) => (
                                                <option
                                                    key={group.id}
                                                    value={group.id}
                                                >
                                                    {group.name}
                                                </option>
                                            ))}
                                    </select>
                                </label>
                            )}
                            <label className={styles.assignmentModalField}>
                                <span>عنوان</span>
                                <input
                                    type="text"
                                    value={assignmentModal.title}
                                    onChange={(event) =>
                                        handleAssignmentModalChange(
                                            "title",
                                            event.target.value,
                                        )
                                    }
                                    placeholder="عنوان تکلیف"
                                    required
                                />
                            </label>
                            <label className={styles.assignmentModalField}>
                                <span>توضیحات</span>
                                <textarea
                                    rows={4}
                                    value={assignmentModal.description}
                                    onChange={(event) =>
                                        handleAssignmentModalChange(
                                            "description",
                                            event.target.value,
                                        )
                                    }
                                    placeholder="توضیحات تکلیف"
                                />
                            </label>
                            <div className={styles.assignmentModalActions}>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    fullWidth={false}
                                    onClick={closeAssignmentModal}
                                >
                                    انصراف
                                </Button>
                                <Button
                                    type="submit"
                                    size="sm"
                                    fullWidth={false}
                                    loading={
                                        assignmentActionLoading === "create" ||
                                        assignmentActionLoading ===
                                            `${assignmentModal.assignmentId}-edit`
                                    }
                                    loadingType="button"
                                >
                                    {assignmentModal.mode === "create"
                                        ? "ایجاد تکلیف"
                                        : "ذخیره تغییرات"}
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <div className={styles.header}>
                <div>
                    <h2 className={styles.title}>داشبورد یادگیری</h2>
                    <p className={styles.subtitle}>
                        تکالیف، گروه‌ها و کارت‌ها را یک‌جا مدیریت کن
                    </p>
                </div>
                <div className={styles.headerActions}>
                    <Button
                        className={styles.refreshBtn}
                        variant="outline"
                        size="sm"
                        fullWidth={false}
                        onClick={() => fetchDashboardData({ silent: true })}
                        disabled={refreshing}
                        loading={refreshing}
                        loadingType="button"
                    >
                        {refreshing ? "..." : "بروزرسانی"}
                    </Button>
                    <Button
                        className={styles.logout}
                        variant="danger"
                        size="sm"
                        fullWidth={false}
                        onClick={handleLogout}
                        loading={false}
                        loadingType="button"
                    >
                        خروج
                    </Button>
                </div>
            </div>

            <Button
                variant="secondary"
                onClick={handleReviewAll}
                className={styles.reviewAllBtn}
                disabled={reviewAllLoading}
                loading={reviewAllLoading}
                loadingType="button"
            >
                📚 مرور همه کارت‌های امروز
            </Button>

            <div className={styles.mobileTabs}>
                <button
                    type="button"
                    className={`${styles.mobileTabBtn} ${mobileBoardTab === "assignments" ? styles.mobileTabActive : ""}`}
                    onClick={() => setMobileBoardTab("assignments")}
                >
                    تکالیف
                </button>
                <button
                    type="button"
                    className={`${styles.mobileTabBtn} ${mobileBoardTab === "groups" ? styles.mobileTabActive : ""}`}
                    onClick={() => setMobileBoardTab("groups")}
                >
                    گروه‌ها
                </button>
            </div>

            <div className={styles.assignmentsPanelWrapper}>
                <section
                    className={`${styles.assignmentsPanel} ${mobileBoardTab !== "assignments" ? styles.mobileHidden : ""}`}
                >
                    <div className={styles.panelHeader}>
                        <h4 className={styles.panelKicker}>تکالیف</h4>
                        <span className={styles.panelCount}>
                            {numberFormatter.format(assignments.length)} مورد
                        </span>
                    </div>

                    <Button
                        variant="primary"
                        size="sm"
                        className={styles.newassignment}
                        onClick={openCreateAssignmentModal}
                        disabled={assignmentActionLoading === "create"}
                        loading={assignmentActionLoading === "create"}
                        loadingType="button"
                    >
                        {assignmentActionLoading === "create"
                            ? "در حال ساخت..."
                            : "تکلیف جدید"}
                    </Button>

                    {!assignments.length ? (
                        <div className={styles.emptyState}>
                            تکلیف فعالی برای نمایش وجود ندارد.
                        </div>
                    ) : (
                        <div className={styles.assignmentList}>
                            {assignments
                                .slice() // copy
                                .sort(
                                    (a, b) =>
                                        Number(a.isApproved) -
                                        Number(b.isApproved),
                                ) // unapproved first
                                .slice(0, 4)
                                .map((assignment) => {
                                    const statusClass =
                                        styles[
                                            `status${capitalize(assignment.status)}`
                                        ] || styles.statusPending;
                                    const cardClass =
                                        styles[
                                            `card${capitalize(assignment.status)}`
                                        ] || styles.cardPending;
                                    const approving =
                                        assignmentActionLoading ===
                                        `${assignment.id}-approve`;
                                    const editing =
                                        assignmentActionLoading ===
                                        `${assignment.id}-edit`;
                                    const deleting =
                                        assignmentActionLoading ===
                                        `${assignment.id}-delete`;
                                    // Add extra class for unapproved assignments
                                    const unapprovedClass =
                                        !assignment.isApproved
                                            ? styles.unapprovedAssignment
                                            : "";
                                    return (
                                        <article
                                            key={assignment.id}
                                            className={`${styles.assignmentCard} ${cardClass} ${unapprovedClass}`}
                                        >
                                            <div
                                                className={styles.assignmentTop}
                                            >
                                                <h4
                                                    className={
                                                        styles.assignmentTitle
                                                    }
                                                >
                                                    {assignment.title}
                                                </h4>

                                                {!assignment.isApproved && (
                                                    <span
                                                        className={
                                                            styles.unapprovedLabel
                                                        }
                                                    >
                                                        در انتظار تایید
                                                    </span>
                                                )}
                                            </div>
                                            {assignment.description && (
                                                <p
                                                    className={
                                                        styles.assignmentDescription
                                                    }
                                                >
                                                    {assignment.description}
                                                </p>
                                            )}
                                            <div
                                                className={
                                                    styles.assignmentMeta
                                                }
                                            >
                                                {assignment.dueLabel !== "نداره" && (
                                                    <span>
                                                        مهلت: {" "}
                                                        {assignment.dueLabel}
                                                    </span>
                                                )}
                                                {assignment.deckTitle && (
                                                    <span>
                                                        دسته:{" "}
                                                        {assignment.deckTitle}
                                                    </span>
                                                )}
                                                {assignment.isApproved && (
                                                    <span>تایید شده</span>
                                                )}
                                            </div>
                                            <div
                                                className={
                                                    styles.assignmentFooter
                                                }
                                            >
                                                {assignment.progress !==
                                                    null && (
                                                    <>
                                                        <div
                                                            className={
                                                                styles.assignmentProgressTrack
                                                            }
                                                        >
                                                            <div
                                                                className={
                                                                    styles.assignmentProgressFill
                                                                }
                                                                style={{
                                                                    width: `${assignment.progress}%`,
                                                                }}
                                                            />
                                                        </div>
                                                        <span
                                                            className={
                                                                styles.assignmentProgressLabel
                                                            }
                                                        >
                                                            {
                                                                assignment.progress
                                                            }
                                                            %
                                                        </span>
                                                    </>
                                                )}
                                            </div>
                                            <div
                                                style={{
                                                    display: "flex",
                                                    gap: 8,
                                                }}
                                            >
                                                {assignment.canApprove &&
                                                    !assignment.isApproved && (
                                                        <Button
                                                            size="sm"
                                                            variant="warning"
                                                            fullWidth={false}
                                                            className={styles.editbtn}
                                                            onClick={() =>
                                                                handleApproveAssignment(
                                                                    assignment,
                                                                )
                                                            }
                                                            disabled={approving}
                                                            loading={approving}
                                                            loadingType="button"
                                                        >
                                                            {approving
                                                                ? "در حال تایید..."
                                                                : "تایید"}
                                                        </Button>
                                                    )}
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    fullWidth={false}
                                                    className={styles.editbtn}
                                                    onClick={() =>
                                                        openEditAssignmentModal(
                                                            assignment,
                                                        )
                                                    }
                                                    disabled={editing}
                                                    loading={editing}
                                                    loadingType="button"
                                                >
                                                    {editing
                                                        ? "در حال ویرایش..."
                                                        : "ویرایش"}
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="danger"
                                                    className={styles.editbtn}
                                                    fullWidth={false}
                                                    onClick={() =>
                                                        handleDeleteAssignment(
                                                            assignment,
                                                        )
                                                    }
                                                    disabled={deleting}
                                                    loading={deleting}
                                                    loadingType="button"
                                                >
                                                    {deleting
                                                        ? "در حال حذف..."
                                                        : "حذف"}
                                                </Button>
                                            </div>
                                        </article>
                                    );
                                })}
                        </div>
                    )}
                </section>
            </div>

            <div
                className={`${styles.groupsPanelWrapper} ${mobileBoardTab !== "groups" ? styles.mobileHidden : ""}`}
            >
                <div className={styles.panelHeader}>
                    <h4 className={styles.panelKicker}>گروه‌ها</h4>
                    <span className={styles.panelCount}>
                        {numberFormatter.format(groups.length)} گروه
                    </span>
                </div>

                {!groups.length ? (
                    <div className={styles.emptyState}>
                        هنوز عضو هیچ گروهی نشده‌ای.
                    </div>
                ) : (
                    <div className={styles.groupList}>
                        {groups.slice(0, 6).map((group) => (
                            <article
                                key={group.id}
                                className={styles.groupCard}
                                onClick={() => handleGroupClick(group)}
                                style={{ cursor: "pointer" }}
                            >
                                <div
                                    className={styles.groupAvatar}
                                    style={{ backgroundColor: group.accent }}
                                >
                                    {getGroupInitial(group.name)}
                                </div>

                                <div className={styles.groupContent}>
                                    <div className={styles.groupHeader}>
                                        <h4 className={styles.groupTitle}>
                                            {group.name}
                                        </h4>

                                    </div>
                                    {group.description && (
                                        <p className={styles.groupDescription}>
                                            {group.description}
                                        </p>
                                    )}
                                    <div className={styles.groupMeta}>
                                        <span>
                                            {numberFormatter.format(
                                                group.membersCount,
                                            )}{" "}
                                            عضو
                                        </span>
                                        <span>
                                            {numberFormatter.format(
                                                group.assignmentsCount,
                                            )}{" "}
                                            تکلیف فعال
                                        </span>
                                    </div>
                                    {!group.isMember && (
                                        <Button
                                            variant="primary"
                                            size="sm"
                                            fullWidth={false}
                                            className={styles.membershipBtn}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleGroupMembership(group);
                                            }}
                                            disabled={
                                                groupActionLoading ===
                                                String(group.id)
                                            }
                                            loading={
                                                groupActionLoading ===
                                                String(group.id)
                                            }
                                            loadingType="button"
                                        >
                                            {groupActionLoading === String(group.id)
                                                ? "در حال انجام..."
                                                : "عضویت در گروه"}
                                        </Button>
                                    )}
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </div>

            <hr className={styles.divider} />

            <div className={styles.deckSectionHeader}>
                <h3 className={styles.deckSectionTitle}>دسته کارت‌ها</h3>
                <span className={styles.deckCounter}>
                    {numberFormatter.format(decks.length)} مورد
                </span>
            </div>

            {!decks.length ? (
                <div className={styles.emptyState}>هنوز دکی ندارید.</div>
            ) : (
                decks.map((deck) => (
                    <DeckCard
                        key={deck.code}
                        deck={deck}
                        onToggleFollow={() =>
                            fetchDashboardData({ silent: true })
                        }
                    />
                ))
            )}
        </>
    );
}
