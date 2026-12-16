package com.uniline.app

import android.app.Application
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import com.uniline.app.core.security.TokenManager
import com.uniline.app.data.local.UniLineDatabase
import com.uniline.app.data.remote.ApiClient
import com.uniline.app.data.repository.UniLineRepository
import com.uniline.app.data.sync.SyncWorker
import java.util.concurrent.TimeUnit

class UniLineApplication : Application() {
    lateinit var repository: UniLineRepository
        private set

    override fun onCreate() {
        super.onCreate()
        val tokenManager = TokenManager(this)
        val apiClient = ApiClient(tokenManager)
        val database = UniLineDatabase.build(this)
        repository = UniLineRepository(apiClient, database.dao(), tokenManager)

        scheduleBackgroundSync()
    }

    private fun scheduleBackgroundSync() {
        val constraints = Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .build()
        val request = PeriodicWorkRequestBuilder<SyncWorker>(30, TimeUnit.MINUTES)
            .setConstraints(constraints)
            .build()
        WorkManager.getInstance(this).enqueueUniquePeriodicWork(
            "uniline_periodic_sync",
            ExistingPeriodicWorkPolicy.KEEP,
            request
        )
    }
}
