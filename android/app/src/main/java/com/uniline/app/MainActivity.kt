package com.uniline.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.viewModels
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Assignment
import androidx.compose.material.icons.automirrored.rounded.MenuBook
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.CloudOff
import androidx.compose.material.icons.rounded.Dashboard
import androidx.compose.material.icons.rounded.Grade
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Snackbar
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.uniline.app.features.auth.LoginScreen
import com.uniline.app.features.dashboard.GradesOrJournalScreen
import com.uniline.app.features.dashboard.GroupsListScreen
import com.uniline.app.features.dashboard.HomeDashboardScreen
import com.uniline.app.features.dashboard.NotificationsScreen
import com.uniline.app.features.dashboard.ProfileScreen
import com.uniline.app.features.dashboard.TasksAndNotesScreen
import com.uniline.app.features.main.UniLineViewModel
import com.uniline.app.features.schedule.SmartScheduleScreen
import com.uniline.app.ui.theme.CampusSkylineCanvas
import com.uniline.app.ui.theme.UniLineLogoCanvas
import com.uniline.app.ui.theme.UniLineTheme
import com.uniline.app.ui.theme.uniColors
import com.uniline.app.ui.theme.uniStrings

class MainActivity : ComponentActivity() {
    private val viewModel: UniLineViewModel by viewModels {
        UniLineViewModel.Factory((application as UniLineApplication).repository)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            val state by viewModel.uiState.collectAsState()
            UniLineTheme(themeMode = state.themeMode, language = state.language) {
                UniLineRoot(viewModel = viewModel)
            }
        }
    }
}

private data class NavTab(val label: String, val icon: ImageVector, val route: String)

@Composable
private fun UniLineRoot(viewModel: UniLineViewModel) {
    val state by viewModel.uiState.collectAsState()
    val c = MaterialTheme.uniColors
    val s = MaterialTheme.uniStrings
    val snackbarHostState = remember { SnackbarHostState() }

    LaunchedEffect(state.toastMessage) {
        state.toastMessage?.let { msg ->
            snackbarHostState.showSnackbar(msg)
            viewModel.clearToast()
        }
    }

    // Atmospheric Reference-Matched Splash Screen
    if (state.isSplashLoading) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Brush.verticalGradient(listOf(c.loginBgTop, c.loginBgMid, c.loginBgBot)))
        ) {
            CampusSkylineCanvas(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .fillMaxWidth()
                    .height(170.dp)
            )
            Column(
                modifier = Modifier.align(Alignment.Center),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Box(
                    modifier = Modifier
                        .size(84.dp)
                        .clip(RoundedCornerShape(26.dp))
                        .background(c.mint.copy(alpha = 0.16f))
                        .border(1.5.dp, c.mint.copy(alpha = 0.45f), RoundedCornerShape(26.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    UniLineLogoCanvas(size = 50.dp)
                }
                Spacer(Modifier.height(18.dp))
                Text("UniLine", fontSize = 34.sp, fontWeight = FontWeight.ExtraBold, color = c.text)
                Spacer(Modifier.height(4.dp))
                Text(s.appTagline, fontSize = 14.sp, color = c.muted)
            }
        }
        return
    }

    val user = state.user
    if (user == null) {
        LoginScreen(
            initialServerUrl = state.serverUrl,
            currentLanguage = state.language,
            isLoading = state.isLoading,
            errorMessage = state.errorMessage,
            onLanguageChange = { viewModel.setLanguage(it) },
            onLogin = { id, pwd, url -> viewModel.login(id, pwd, url) }
        )
        return
    }

    // Role-based Bottom Navigation — reactively localized in RU / KK / EN!
    val tabs = remember(user.role, s) {
        when (user.role) {
            "TEACHER" -> listOf(
                NavTab(s.navHome, Icons.Rounded.Home, "home"),
                NavTab(s.navSchedule, Icons.Rounded.CalendarMonth, "schedule"),
                NavTab(s.navJournal, Icons.AutoMirrored.Rounded.MenuBook, "grades"),
                NavTab(s.navTasks, Icons.AutoMirrored.Rounded.Assignment, "tasks"),
                NavTab(s.navProfile, Icons.Rounded.Person, "profile")
            )
            "ADMIN" -> listOf(
                NavTab(s.navDashboard, Icons.Rounded.Dashboard, "home"),
                NavTab(s.navSchedule, Icons.Rounded.CalendarMonth, "schedule"),
                NavTab(s.navJournal, Icons.AutoMirrored.Rounded.MenuBook, "grades"),
                NavTab(s.navGroups, Icons.Rounded.Groups, "groups"),
                NavTab(s.navProfile, Icons.Rounded.Person, "profile")
            )
            else -> listOf(
                NavTab(s.navHome, Icons.Rounded.Home, "home"),
                NavTab(s.navSchedule, Icons.Rounded.CalendarMonth, "schedule"),
                NavTab(s.navGrades, Icons.Rounded.Grade, "grades"),
                NavTab(s.navTasks, Icons.AutoMirrored.Rounded.Assignment, "tasks"),
                NavTab(s.navProfile, Icons.Rounded.Person, "profile")
            )
        }
    }

    var selectedTab by remember(user.role) { mutableIntStateOf(0) }
    var showNotificationsOverlay by remember { mutableStateOf(false) }

    fun navigateToRoute(route: String) {
        showNotificationsOverlay = false
        val idx = tabs.indexOfFirst { it.route == route }
        if (idx >= 0) selectedTab = idx
    }

    Scaffold(
        containerColor = c.bg,
        snackbarHost = {
            SnackbarHost(snackbarHostState) { data ->
                Snackbar(
                    snackbarData = data,
                    containerColor = c.cardElevated,
                    contentColor = c.text,
                    shape = RoundedCornerShape(14.dp)
                )
            }
        },
        bottomBar = {
            Column {
                HorizontalDivider(color = c.border, thickness = 1.dp)
                NavigationBar(containerColor = c.navBg, tonalElevation = 0.dp) {
                    tabs.forEachIndexed { index, tab ->
                        val active = !showNotificationsOverlay && selectedTab == index
                        NavigationBarItem(
                            selected = active,
                            onClick = {
                                showNotificationsOverlay = false
                                selectedTab = index
                            },
                            icon = { Icon(tab.icon, contentDescription = null) },
                            label = {
                                Text(
                                    tab.label,
                                    fontSize = 9.5.sp,
                                    letterSpacing = (-0.25).sp,
                                    maxLines = 1,
                                    softWrap = false,
                                    overflow = TextOverflow.Ellipsis,
                                    fontWeight = if (active) FontWeight.ExtraBold else FontWeight.Medium
                                )
                            },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = c.mint,
                                selectedTextColor = c.mint,
                                unselectedIconColor = c.muted,
                                unselectedTextColor = c.muted,
                                indicatorColor = c.mint.copy(alpha = 0.14f)
                            )
                        )
                    }
                }
            }
        }
    ) { innerPadding ->
        Column(modifier = Modifier.fillMaxSize().padding(innerPadding)) {
            // OFFLINE Banner
            if (state.isOffline) {
                Surface(color = c.yellow.copy(alpha = 0.16f), modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Rounded.CloudOff, null, tint = c.yellow, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.size(8.dp))
                        Text(
                            s.offlineBanner,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = c.yellow
                        )
                    }
                }
            }

            if (showNotificationsOverlay) {
                NotificationsScreen(
                    state = state,
                    onMarkAllRead = { viewModel.markAllNotificationsRead() },
                    onBack = { showNotificationsOverlay = false }
                )
            } else {
                when (tabs[selectedTab].route) {
                    "home" -> HomeDashboardScreen(
                        state = state,
                        onNavigateRoute = { navigateToRoute(it) },
                        onOpenNotifications = { showNotificationsOverlay = true },
                        onQrCheckIn = { viewModel.submitQrCheckIn(it) },
                        onSaveLessonNote = { title, content -> viewModel.addNote(title, content) },
                        onRefresh = { viewModel.refreshAll() }
                    )
                    "schedule" -> SmartScheduleScreen(
                        schedule = state.schedule,
                        userRole = user.role,
                        onSaveLessonNote = { title, content -> viewModel.addNote(title, content) }
                    )
                    "grades" -> GradesOrJournalScreen(
                        state = state,
                        onSelectGroup = { viewModel.selectJournalGroup(it) },
                        onSelectSubject = { viewModel.selectJournalSubject(it) },
                        onSelectDate = { viewModel.selectGradeDate(it) },
                        onSaveGrade = { stId, existingId, score, comment, dateIso ->
                            viewModel.saveStudentGrade(stId, existingId, score, comment, dateIso)
                        }
                    )
                    "groups" -> GroupsListScreen(
                        state = state,
                        onOpenGroupJournal = { groupId ->
                            viewModel.selectJournalGroup(groupId)
                            navigateToRoute("grades")
                        }
                    )
                    "tasks" -> TasksAndNotesScreen(
                        state = state,
                        onSubmitAssignment = { id, ans -> viewModel.submitAssignment(id, ans) },
                        onAddNote = { t, content -> viewModel.addNote(t, content) },
                        onToggleNote = { id, done -> viewModel.toggleNote(id, done) },
                        onDeleteNote = { id -> viewModel.deleteNote(id) }
                    )
                    "profile" -> ProfileScreen(
                        state = state,
                        onThemeChange = { viewModel.setThemeMode(it) },
                        onLanguageChange = { viewModel.setLanguage(it) },
                        onServerUrlChange = { viewModel.updateServerUrl(it) },
                        onRefresh = { viewModel.refreshAll() },
                        onLogout = { viewModel.logout() }
                    )
                }
            }
        }
    }
}
