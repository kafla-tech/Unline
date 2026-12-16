package com.uniline.app.data.remote

import com.uniline.app.core.security.TokenManager
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import java.util.concurrent.TimeUnit

class ApiClient(private val tokenManager: TokenManager) {
    @Volatile
    private var currentBaseUrl: String = tokenManager.serverUrl

    @Volatile
    private var apiInstance: UniLineApi = buildApi(currentBaseUrl)

    fun api(): UniLineApi {
        val desired = tokenManager.serverUrl
        if (desired != currentBaseUrl) {
            synchronized(this) {
                if (desired != currentBaseUrl) {
                    currentBaseUrl = desired
                    apiInstance = buildApi(desired)
                }
            }
        }
        return apiInstance
    }

    private fun buildApi(baseUrl: String): UniLineApi {
        val logging = HttpLoggingInterceptor().apply {
            level = HttpLoggingInterceptor.Level.BASIC
        }
        val client = OkHttpClient.Builder()
            .connectTimeout(10, TimeUnit.SECONDS)
            .readTimeout(15, TimeUnit.SECONDS)
            .addInterceptor { chain ->
                val reqBuilder = chain.request().newBuilder()
                tokenManager.accessToken?.let { token ->
                    reqBuilder.addHeader("Authorization", "Bearer $token")
                }
                chain.proceed(reqBuilder.build())
            }
            .addInterceptor(logging)
            .build()

        return Retrofit.Builder()
            .baseUrl(baseUrl)
            .client(client)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
            .create(UniLineApi::class.java)
    }
}
